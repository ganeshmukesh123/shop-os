import { and, asc, eq } from "drizzle-orm";
import {
  CoreError,
  assertQuantity,
  billsSaveInput,
  businessDateOf,
  computeBill,
  financialYearOfBusinessDate,
  formatBillNumber,
  isStocklessVariant,
  mrpCapPerBaseUnit,
  roundBillTotal,
  spreadBillDiscount,
  type BillsSaveInput,
  type IBill,
  type IBillLine,
  type IItem,
} from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import { itemVariant } from "../../db/itemSchema";
import { party } from "../../db/partySchema";
import type { ICtx } from "../../db/seed";
import { itemBatch, priceTier } from "../../db/variantDetailSchema";
import { BillRepository } from "../../repositories/BillRepository";
import { ItemRepository, getVariantSystemKey } from "../../repositories/ItemRepository";
import { SalesStatRepository } from "../../repositories/SalesStatRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { StockRepository } from "../../repositories/StockRepository";
import { LedgerService } from "../ledger/LedgerService";
import { createPartyLedgerPort } from "../ledger/partyLedgerAdapter";
import {
  enforceBillApprovals,
  type IControlActor,
  type IGatedRequirement,
} from "../BillingService/billApprovals";
import { toBaseLines } from "../BillingService/enteredUnits";
import { prepareMachineTintLine, resolveLineItemId } from "../BillingService/machineTintLines";
import { prepareTintedLine, tintColumns, tintedOf } from "../BillingService/tintedLines";
import { writeTintedLine } from "../BillingService/tintedMovements";

interface IResolvedVariantMeta {
  item: IItem;
  purchasePricePaise: number | null;
  isWarrantyTracked: boolean;
}

interface IResolvedLineBatch {
  batchId: string | null;
  mrpCapPaise: number | null;
  unitCostPaise: number | null;
}

function itemsWithNegativeStock(items: ItemRepository, itemIds: string[]): IItem[] {
  return [...new Set(itemIds)]
    .map((itemId) => items.get(itemId)!)
    .filter((item) => item.stockMilli < 0);
}

function resolvePartyRow(tx: Handle, ctx: ICtx, partyId: string | undefined) {
  if (!partyId) return null;
  const row = tx
    .select({ id: party.id, name: party.name, priceTierId: party.priceTierId })
    .from(party)
    .where(and(eq(party.id, partyId), eq(party.businessId, ctx.businessId)))
    .get();
  if (!row) {
    throw new CoreError("NOT_FOUND", "Party not found");
  }
  return row;
}

function resolvePriceTier(
  tx: Handle,
  ctx: ICtx,
  tierCode: string | undefined,
  partyTierId: string | null,
) {
  if (tierCode) {
    const byCode = tx
      .select()
      .from(priceTier)
      .where(and(eq(priceTier.businessId, ctx.businessId), eq(priceTier.code, tierCode)))
      .get();
    if (!byCode) {
      throw new CoreError("NOT_FOUND", `Unknown price tier: ${tierCode}`);
    }
    return byCode;
  }
  if (partyTierId) {
    const byId = tx
      .select()
      .from(priceTier)
      .where(and(eq(priceTier.businessId, ctx.businessId), eq(priceTier.id, partyTierId)))
      .get();
    if (byId) return byId;
  }
  const defaultTier = tx
    .select()
    .from(priceTier)
    .where(and(eq(priceTier.businessId, ctx.businessId), eq(priceTier.isDefault, 1)))
    .get();
  return defaultTier ?? null;
}

function loadVariantMeta(
  tx: Handle,
  ctx: ICtx,
  items: ItemRepository,
  itemId: string,
): IResolvedVariantMeta {
  const catalogItem = items.get(itemId);
  if (!catalogItem) throw new CoreError("NOT_FOUND", "Item not found on the bill");
  if (!catalogItem.active) {
    throw new CoreError("ITEM_INACTIVE", `${catalogItem.name} is inactive`);
  }
  const variantRow = tx
    .select({
      purchasePricePaise: itemVariant.purchasePricePaise,
      warrantyMonths: itemVariant.warrantyMonths,
      isSerialTracked: itemVariant.isSerialTracked,
    })
    .from(itemVariant)
    .where(and(eq(itemVariant.id, itemId), eq(itemVariant.businessId, ctx.businessId)))
    .get();
  const isWarrantyTracked =
    (variantRow?.warrantyMonths !== null &&
      variantRow?.warrantyMonths !== undefined &&
      variantRow.warrantyMonths > 0) ||
    variantRow?.isSerialTracked === 1;
  return {
    item: catalogItem,
    purchasePricePaise: variantRow?.purchasePricePaise ?? null,
    isWarrantyTracked,
  };
}

function resolveLineBatch(
  tx: Handle,
  ctx: ICtx,
  variantId: string,
  requestedBatchId: string | null | undefined,
  fallbackPurchasePricePaise: number | null,
): IResolvedLineBatch {
  const batches = tx
    .select()
    .from(itemBatch)
    .where(and(eq(itemBatch.variantId, variantId), eq(itemBatch.shopId, ctx.shopId)))
    .orderBy(asc(itemBatch.receivedAt), asc(itemBatch.id))
    .all();

  const chosen = requestedBatchId
    ? batches.find((batch) => batch.id === requestedBatchId)
    : (batches[0] ?? null);

  if (requestedBatchId && !chosen) {
    throw new CoreError("NOT_FOUND", "Batch not found for item");
  }

  const mrpCapPaise = chosen ? mrpCapPerBaseUnit(chosen.mrpPaise, chosen.mrpPackQtyMilli) : null;
  const unitCostPaise = chosen?.landedCostPaise ?? fallbackPurchasePricePaise;
  return {
    batchId: chosen?.id ?? null,
    mrpCapPaise,
    unitCostPaise,
  };
}

function lineCostTotalPaise(unitCostPaise: number | null, quantityMilli: number): number | null {
  if (unitCostPaise === null) return null;
  return Math.floor((unitCostPaise * quantityMilli + 500) / 1000);
}

/**
 * Single-transaction bill save use case (spec 003 T025, split from BillingService.ts).
 * Enforces idempotency, party/tier/warranty customer rules, MRP cap & cost snapshots,
 * proportional bill-discount shares, stock movements, credit ledger posting, and approvals.
 */
export function saveBillUseCase(
  db: DB,
  ctx: ICtx,
  raw: BillsSaveInput,
  now: Date = new Date(),
  userId: string | null = null,
  actor?: IControlActor,
): { bill: IBill; lines: IBillLine[]; negativeStockItems: IItem[] } {
  const input = billsSaveInput.parse(raw);
  if (input.lines.length === 0) {
    throw new CoreError("EMPTY_BILL", "A bill needs at least one line");
  }

  return db.transaction((tx) => {
    const items = new ItemRepository(tx, ctx);
    const stock = new StockRepository(tx, ctx);
    const bills = new BillRepository(tx, ctx);
    const profile = new SettingsRepository(tx, ctx).get();

    const alreadySaved = bills.findByClientBillId(input.clientBillId);
    if (alreadySaved) {
      return {
        ...alreadySaved,
        negativeStockItems: itemsWithNegativeStock(
          items,
          alreadySaved.lines.map((savedLine) => savedLine.itemId),
        ),
      };
    }

    const partyRow = resolvePartyRow(tx, ctx, input.partyId);
    const resolvedTier = resolvePriceTier(tx, ctx, input.tierCode, partyRow?.priceTierId ?? null);

    // Non-Retail price tiers require a customer party (spec 003 FR-007 / T023).
    if (resolvedTier && resolvedTier.isDefault === 0 && !partyRow) {
      throw new CoreError("CUSTOMER_REQUIRED", "Select a customer for non-Retail price tiers.");
    }

    const inputLines = input.lines.map((lineInput) => ({
      ...lineInput,
      itemId: resolveLineItemId(tx, ctx, lineInput.itemId),
    }));
    const baseLines = toBaseLines(tx, ctx, inputLines, (itemId) => items.get(itemId)?.unit);
    const resolvedMeta = baseLines.map((lineInput) => {
      const meta = loadVariantMeta(tx, ctx, items, lineInput.itemId);
      assertQuantity(lineInput.quantityMilli, meta.item.allowsDecimal);
      return meta;
    });

    // Warranty-tracked items require a customer party (spec 003 FR-007 / T023).
    if (!partyRow && resolvedMeta.some((meta) => meta.isWarrantyTracked)) {
      throw new CoreError("CUSTOMER_REQUIRED", "Select a customer for warranty-tracked items.");
    }

    const systemKeys = baseLines.map((lineInput) => getVariantSystemKey(tx, lineInput.itemId));
    const tinted = baseLines.map((lineInput) => prepareTintedLine(tx, ctx, lineInput));
    const machineTinted = baseLines.map((lineInput, lineIndex) =>
      prepareMachineTintLine(tx, ctx, lineInput, systemKeys[lineIndex] ?? null),
    );
    const pricedLines = baseLines.map((lineInput, lineIndex) => ({
      ...lineInput,
      ratePaise: tinted[lineIndex]?.unitPricePaise ?? lineInput.ratePaise,
    }));

    const lineBatches = pricedLines.map((lineInput, lineIndex) =>
      resolveLineBatch(
        tx,
        ctx,
        lineInput.itemId,
        input.lines[lineIndex]?.batchId,
        resolvedMeta[lineIndex]!.purchasePricePaise,
      ),
    );

    // Hard MRP cap check (matches bill_line CHECK constraint).
    pricedLines.forEach((lineInput, lineIndex) => {
      const mrpCapPaise = lineBatches[lineIndex]!.mrpCapPaise;
      if (mrpCapPaise !== null && lineInput.ratePaise > mrpCapPaise) {
        throw new CoreError("ABOVE_MRP", `${resolvedMeta[lineIndex]!.item.name} exceeds MRP cap.`, {
          lineNo: lineIndex + 1,
          ratePaise: lineInput.ratePaise,
          mrpCapPaise,
        });
      }
    });

    const totals = computeBill({
      lines: pricedLines,
      billDiscountPaise: input.billDiscountPaise,
    });
    const discountShares = spreadBillDiscount(totals.lineAmounts, totals.billDiscountPaise);

    const billedAt = now.getTime();
    const businessDate = businessDateOf(billedAt, profile.timeZone);
    const billFinancialYear = financialYearOfBusinessDate(businessDate);
    const { seq, numberSeriesId } = bills.nextSeq(
      profile.seriesCode,
      billFinancialYear,
      profile.numberTemplate,
    );
    const number = formatBillNumber(
      profile.numberTemplate,
      profile.seriesCode,
      billFinancialYear,
      seq,
    );
    const rounded = roundBillTotal(totals.grandTotalPaise, profile.roundBillTotal);
    const ledgerPort = createPartyLedgerPort(new LedgerService(db, ctx));

    let overCreditRequirement: IGatedRequirement | null = null;
    if (input.paymentMode === "credit") {
      if (!partyRow) {
        throw new CoreError("CREDIT_NEEDS_PARTY", "Choose a party for a credit bill.");
      }
      const creditCheck = ledgerPort.checkCredit(tx, {
        partyId: partyRow.id,
        newCreditPaise: rounded.roundedTotalPaise,
        todayBusinessDate: businessDate,
      });
      if (creditCheck.status === "over_limit" || creditCheck.status === "overdue") {
        overCreditRequirement = {
          kind: "over_credit",
          subjectType: "draft_bill",
          subjectId: input.clientBillId,
          amountPaise: rounded.roundedTotalPaise,
          detail: {
            partyId: partyRow.id,
            status: creditCheck.status,
            reason: creditCheck.reason ?? "Over credit limit",
            usedBp: creditCheck.usedBp,
          },
        };
      }
    }

    const snapshotCustomerName = input.customerName?.trim() || partyRow?.name || null;

    const saved = bills.insertBillHeader({
      number,
      seriesCode: profile.seriesCode,
      financialYear: billFinancialYear,
      numberSeriesId,
      seq,
      billedAt,
      businessDate,
      partyId: partyRow?.id ?? null,
      priceTierId: resolvedTier?.id ?? null,
      placeOfSupplyState: input.placeOfSupplyState ?? null,
      quotationId: input.quotationId ?? null,
      customerName: snapshotCustomerName,
      clientBillId: input.clientBillId,
      docTitle: profile.docTitle,
      timeZone: profile.timeZone,
      paymentMode: input.paymentMode,
      linesTotalPaise: totals.linesTotalPaise,
      billDiscountPaise: totals.billDiscountPaise,
      roundOffPaise: rounded.roundOffPaise,
      grandTotalPaise: rounded.roundedTotalPaise,
      userId: actor?.userId ?? userId,
    });

    let creditApprovalId: string | null = null;
    let lineApprovalIds = new Map<number, string>();
    if (actor) {
      const result = enforceBillApprovals(tx, ctx, {
        actor,
        clientBillId: input.clientBillId,
        billId: saved.id,
        billDiscountPaise: input.billDiscountPaise,
        approvalIds: input.approvalIds,
        overCreditRequirement,
        lines: pricedLines.map((lineInput, lineIndex) => ({
          draftLineKey: input.lines[lineIndex]?.draftLineKey,
          itemId: lineInput.itemId,
          itemName: resolvedMeta[lineIndex]!.item.name,
          quantityMilli: lineInput.quantityMilli,
          ratePaise: lineInput.ratePaise,
          lineDiscountPaise: lineInput.lineDiscountPaise,
          amountPaise: totals.lineAmounts[lineIndex]!,
          unitCostPaise: lineBatches[lineIndex]!.unitCostPaise,
          approvalId: input.lines[lineIndex]?.approvalId ?? null,
        })),
      });
      creditApprovalId = result.creditApprovalId;
      lineApprovalIds = result.lineApprovalIds;
    } else if (overCreditRequirement) {
      throw new CoreError("APPROVAL_REQUIRED", "Approval required.", {
        ...overCreditRequirement,
        required: [overCreditRequirement],
      });
    }

    bills.insertTender(saved.id, input.paymentMode, saved.grandTotalPaise, creditApprovalId);

    if (input.paymentMode === "credit" && partyRow && saved.grandTotalPaise > 0) {
      ledgerPort.postBillCredit(tx, {
        partyId: partyRow.id,
        billId: saved.id,
        amountPaise: saved.grandTotalPaise,
        businessDate,
        userId: actor?.userId ?? userId,
        approvalId: creditApprovalId,
        occurredAt: billedAt,
      });
    }

    const lines = bills.insertLines(
      saved.id,
      pricedLines.map((lineInput, lineIndex) => {
        const tintFields = machineTinted[lineIndex] ?? tintColumns(tinted[lineIndex]);
        const batchMeta = lineBatches[lineIndex]!;
        const fallbackLineCost = lineCostTotalPaise(
          batchMeta.unitCostPaise,
          lineInput.quantityMilli,
        );
        return {
          lineNo: lineIndex + 1,
          itemId: lineInput.itemId,
          itemNameSnapshot: resolvedMeta[lineIndex]!.item.name,
          unitSnapshot: resolvedMeta[lineIndex]!.item.unit,
          quantityMilli: lineInput.quantityMilli,
          ratePaise: lineInput.ratePaise,
          lineDiscountPaise: lineInput.lineDiscountPaise,
          billDiscountSharePaise: discountShares[lineIndex] ?? 0,
          amountPaise: totals.lineAmounts[lineIndex]!,
          enteredUom: lineInput.enteredUom,
          qtyEnteredMilli: lineInput.qtyEnteredMilli,
          batchId: batchMeta.batchId,
          mrpCapPaise: batchMeta.mrpCapPaise,
          isManualPrice: input.lines[lineIndex]?.isManualPrice ?? false,
          approvalId: lineApprovalIds.get(lineIndex) ?? input.lines[lineIndex]?.approvalId ?? null,
          quotationLineId: input.lines[lineIndex]?.quotationLineId ?? null,
          ...tintFields,
          costPaise: tintFields.costPaise ?? fallbackLineCost,
        };
      }),
    );

    const stockedLineItemIds: string[] = [];
    baseLines.forEach((lineInput, lineIndex) => {
      const isStockless = isStocklessVariant({ systemKey: systemKeys[lineIndex] });
      if (!isStockless) {
        stock.append({
          itemId: lineInput.itemId,
          quantityMilli: -lineInput.quantityMilli,
          reason: "sale",
          billId: saved.id,
        });
        items.addStockDelta(lineInput.itemId, -lineInput.quantityMilli);
        stockedLineItemIds.push(lineInput.itemId);
      }
    });

    const colorantIds = lines.flatMap((savedLine, lineIndex) =>
      tintedOf(tinted[lineIndex], (tintedLine) =>
        writeTintedLine(
          tx,
          ctx,
          { billId: saved.id, billLineId: savedLine.id, cansMilli: savedLine.quantityMilli },
          tintedLine,
        ),
      ),
    );

    new SalesStatRepository(tx, ctx).recordSale(billedAt, baseLines);
    bills.clearDraft();

    if (actor?.cash && saved.paymentMode === "cash" && saved.grandTotalPaise > 0) {
      actor.cash.record(tx, {
        kind: "cash_sale",
        amountPaise: saved.grandTotalPaise,
        docType: "bill",
        docId: saved.id,
        userId: actor.userId,
      });
    }
    if (actor?.audit) {
      actor.audit.record(tx, {
        action: "bill.save",
        userId: actor.userId,
        entityType: "bill",
        entityId: saved.id,
        afterJson: JSON.stringify({
          number: saved.number,
          paymentMode: saved.paymentMode,
          grandTotalPaise: saved.grandTotalPaise,
        }),
      });
    }

    const negativeStockItems = itemsWithNegativeStock(items, [
      ...stockedLineItemIds,
      ...colorantIds,
    ]);
    return { bill: saved, lines: bills.get(saved.id)!.lines, negativeStockItems };
  });
}
