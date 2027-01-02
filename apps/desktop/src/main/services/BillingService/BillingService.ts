import {
  CoreError,
  assertQuantity,
  billsCancelInput,
  billsSaveInput,
  businessDateOf,
  computeBill,
  financialYearOfBusinessDate,
  formatBillNumber,
  isStocklessVariant,
  roundBillTotal,
  type IBill,
  type IBillLine,
  type BillsCancelInput,
  type BillsListInput,
  type BillsSaveInput,
  type IRecordedNumberGap,
  type IItem,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { BillCancelRepository } from "../../repositories/BillCancelRepository";
import { BillRepository } from "../../repositories/BillRepository";
import { BillSearchRepository } from "../../repositories/BillSearchRepository";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository, getVariantSystemKey } from "../../repositories/ItemRepository";
import { NumberGapRepository } from "../../repositories/NumberGapRepository";
import { SalesStatRepository } from "../../repositories/SalesStatRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { StockRepository } from "../../repositories/StockRepository";
import { finalSurvivorOf } from "../barcode";
import { LedgerService } from "../ledger/LedgerService";
import { createPartyLedgerPort } from "../ledger/partyLedgerAdapter";
import {
  enforceBillApprovals,
  enforceCancelApproval,
  type IControlActor,
  type IGatedRequirement,
} from "./billApprovals";
import { toBaseLines } from "./enteredUnits";
import { prepareMachineTintLine, resolveLineItemId } from "./machineTintLines";
import { prepareTintedLine, tintColumns, tintedOf } from "./tintedLines";
import { writeTintedLine } from "./tintedMovements";

export class BillingService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  /**
   * Validate, then in ONE transaction: take the next number, insert the bill and lines, append one
   * `sale` movement per line, update cached stock and clear the draft. Returns before any printing.
   */
  saveBill(
    raw: BillsSaveInput,
    now: Date = new Date(),
    userId: string | null = null,
    actor?: IControlActor,
  ): { bill: IBill; lines: IBillLine[]; negativeStockItems: IItem[] } {
    const input = billsSaveInput.parse(raw);
    if (input.lines.length === 0)
      throw new CoreError("EMPTY_BILL", "A bill needs at least one line");
    return this.db.transaction((tx) => {
      const items = new ItemRepository(tx, this.ctx);
      const stock = new StockRepository(tx, this.ctx);
      const bills = new BillRepository(tx, this.ctx);
      const profile = new SettingsRepository(tx, this.ctx).get();

      // Idempotent save: a retry, double-click or crash-and-retry with the same id returns the
      // first bill and changes nothing (no second bill, no second stock movement).
      const alreadySaved = bills.findByClientBillId(input.clientBillId);
      if (alreadySaved) {
        return {
          ...alreadySaved,
          negativeStockItems: this.itemsWithNegativeStock(
            items,
            alreadySaved.lines.map((savedLine) => savedLine.itemId),
          ),
        };
      }

      // Resolve hidden system charge keys (e.g. 'tinting') to their seeded variant UUID
      const inputLines = input.lines.map((lineInput) => ({
        ...lineInput,
        itemId: resolveLineItemId(tx, this.ctx, lineInput.itemId),
      }));
      // A line typed in rolls is billed and stocked in metres (spec 002 T034)
      const baseLines = toBaseLines(tx, this.ctx, inputLines, (itemId) => items.get(itemId)?.unit);
      const resolved = baseLines.map((lineInput) => {
        const catalogItem = items.get(lineInput.itemId);
        if (!catalogItem) throw new CoreError("NOT_FOUND", "Item not found on the bill");
        if (!catalogItem.active)
          throw new CoreError("ITEM_INACTIVE", `${catalogItem.name} is inactive`);
        assertQuantity(lineInput.quantityMilli, catalogItem.allowsDecimal);
        return catalogItem;
      });
      const systemKeys = baseLines.map((lineInput) => getVariantSystemKey(tx, lineInput.itemId));
      // Spec 002 T061 + Spec 020 T022: check formula-tint and machine-tint lines before writing
      const tinted = baseLines.map((lineInput) => prepareTintedLine(tx, this.ctx, lineInput));
      const machineTinted = baseLines.map((lineInput, lineIndex) =>
        prepareMachineTintLine(tx, this.ctx, lineInput, systemKeys[lineIndex] ?? null),
      );
      const pricedLines = baseLines.map((lineInput, lineIndex) => ({
        ...lineInput,
        ratePaise: tinted[lineIndex]?.unitPricePaise ?? lineInput.ratePaise,
      }));
      const totals = computeBill({
        lines: pricedLines,
        billDiscountPaise: input.billDiscountPaise,
      });

      // The bill's date and financial year come from the shop's zone, never the device's (FR-019a).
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

      // Lines keep exact paise; only the grand total is rounded, and the difference is kept apart (FR-010a).
      const rounded = roundBillTotal(totals.grandTotalPaise, profile.roundBillTotal);
      const ledgerPort = createPartyLedgerPort(new LedgerService(this.db, this.ctx));

      let overCreditRequirement: IGatedRequirement | null = null;
      if (input.paymentMode === "credit") {
        if (!input.partyId) {
          throw new CoreError("CREDIT_NEEDS_PARTY", "Choose a party for a credit bill.");
        }
        const creditCheck = ledgerPort.checkCredit(tx, {
          partyId: input.partyId,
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
              partyId: input.partyId,
              status: creditCheck.status,
              reason: creditCheck.reason ?? "Over credit limit",
              usedBp: creditCheck.usedBp,
            },
          };
        }
      }

      const saved = bills.insertBillHeader({
        number,
        seriesCode: profile.seriesCode,
        financialYear: billFinancialYear,
        numberSeriesId,
        seq,
        billedAt,
        businessDate,
        partyId: input.partyId ?? null,
        customerName: input.customerName?.trim() || null,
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
      if (actor) {
        const result = enforceBillApprovals(tx, this.ctx, {
          actor,
          clientBillId: input.clientBillId,
          billId: saved.id,
          billDiscountPaise: input.billDiscountPaise,
          approvalIds: input.approvalIds,
          overCreditRequirement,
          lines: pricedLines.map((lineInput, lineIndex) => ({
            draftLineKey: input.lines[lineIndex]?.draftLineKey,
            itemId: lineInput.itemId,
            itemName: resolved[lineIndex]!.name,
            quantityMilli: lineInput.quantityMilli,
            ratePaise: lineInput.ratePaise,
            lineDiscountPaise: lineInput.lineDiscountPaise,
            amountPaise: totals.lineAmounts[lineIndex]!,
          })),
        });
        creditApprovalId = result.creditApprovalId;
      } else if (overCreditRequirement) {
        throw new CoreError("APPROVAL_REQUIRED", "Approval required.", {
          ...overCreditRequirement,
          required: [overCreditRequirement],
        });
      }

      bills.insertTender(saved.id, input.paymentMode, saved.grandTotalPaise, creditApprovalId);

      if (input.paymentMode === "credit" && input.partyId && saved.grandTotalPaise > 0) {
        ledgerPort.postBillCredit(tx, {
          partyId: input.partyId,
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
        pricedLines.map((lineInput, lineIndex) => ({
          lineNo: lineIndex + 1,
          itemId: lineInput.itemId,
          itemNameSnapshot: resolved[lineIndex]!.name,
          unitSnapshot: resolved[lineIndex]!.unit,
          quantityMilli: lineInput.quantityMilli,
          ratePaise: lineInput.ratePaise,
          lineDiscountPaise: lineInput.lineDiscountPaise,
          amountPaise: totals.lineAmounts[lineIndex]!,
          enteredUom: lineInput.enteredUom,
          qtyEnteredMilli: lineInput.qtyEnteredMilli,
          ...(machineTinted[lineIndex] ?? tintColumns(tinted[lineIndex])),
        })),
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
            this.ctx,
            { billId: saved.id, billLineId: savedLine.id, cansMilli: savedLine.quantityMilli },
            tintedLine,
          ),
        ),
      );
      // The 90-day sales that rank the bill search (spec 002 T048)
      new SalesStatRepository(tx, this.ctx).recordSale(billedAt, baseLines);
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

      const negativeStockItems = this.itemsWithNegativeStock(items, [
        ...stockedLineItemIds,
        ...colorantIds,
      ]);
      // Read back, so a tinted line comes with its colorants as bills.get gives them (T067)
      return { bill: saved, lines: bills.get(saved.id)!.lines, negativeStockItems };
    });
  }

  private itemsWithNegativeStock(items: ItemRepository, itemIds: string[]): IItem[] {
    return [...new Set(itemIds)]
      .map((itemId) => items.get(itemId)!)
      .filter((item) => item.stockMilli < 0);
  }

  /**
   * Cancel a posted bill (FR-017) in ONE transaction: mark it Cancelled with the reason, then append
   * one equal and opposite `sale_cancel` movement per `sale` movement and give the stock back. The bill, its
   * lines and the original `sale` movements are never changed, and its number is never reused.
   */
  cancelBill(
    raw: BillsCancelInput,
    now: Date = new Date(),
    actor?: IControlActor,
  ): { bill: IBill } {
    const input = billsCancelInput.parse(raw);
    const reason = input.reason.trim();
    if (!reason) throw new CoreError("REASON_REQUIRED", "Say why the bill is being cancelled");

    return this.db.transaction((tx) => {
      const bills = new BillRepository(tx, this.ctx);
      const savedBill = bills.get(input.id);
      if (!savedBill) throw new CoreError("NOT_FOUND", "Bill not found");
      const targetBillId = savedBill.bill.id;
      if (actor) {
        enforceCancelApproval(tx, this.ctx, {
          actor,
          billId: targetBillId,
          billNumber: savedBill.bill.number,
          approvalId: input.approvalId,
        });
      }
      const wasPosted = new BillCancelRepository(tx, this.ctx).markCancelled(
        targetBillId,
        reason,
        now.getTime(),
      );
      if (!wasPosted) throw new CoreError("ALREADY_CANCELLED", "This bill is already cancelled");
      if (savedBill.bill.paymentMode === "credit") {
        const profile = new SettingsRepository(tx, this.ctx).get();
        const ledgerPort = createPartyLedgerPort(new LedgerService(this.db, this.ctx));
        ledgerPort.reverseBillCredit(tx, {
          billId: targetBillId,
          businessDate: businessDateOf(now.getTime(), profile.timeZone),
          note: reason,
          userId: actor?.userId ?? null,
          occurredAt: now.getTime(),
        });
      }
      if (
        actor?.cash &&
        savedBill.bill.paymentMode === "cash" &&
        savedBill.bill.grandTotalPaise > 0
      ) {
        actor.cash.record(tx, {
          kind: "cash_sale_reverse",
          amountPaise: -savedBill.bill.grandTotalPaise,
          docType: "bill",
          docId: targetBillId,
          userId: actor.userId,
        });
      }
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "bill.cancel",
          userId: actor.userId,
          entityType: "bill",
          entityId: targetBillId,
          beforeJson: JSON.stringify({ status: "posted" }),
          afterJson: JSON.stringify({ status: "cancelled", cancelReason: reason }),
          reason,
        });
      }

      const stock = new StockRepository(tx, this.ctx);
      const items = new ItemRepository(tx, this.ctx);
      const families = new FamilyRepository(tx, this.ctx);
      // Every sale movement of the current version, the colorants of a tinted can included (spec 002 T062)
      const sales = stock.forBill(targetBillId).filter((movement) => movement.reason === "sale");
      for (const sale of sales) {
        const survivorId = finalSurvivorOf(families, sale.itemId);
        stock.append({
          itemId: survivorId,
          quantityMilli: -sale.quantityMilli,
          reason: "sale_cancel",
          billId: targetBillId,
        });
        items.addStockDelta(survivorId, -sale.quantityMilli);
      }
      new SalesStatRepository(tx, this.ctx).recompute(
        now,
        savedBill.lines.map((savedLine) => savedLine.itemId),
      );
      return { bill: bills.get(targetBillId)!.bill };
    });
  }

  /** Search the saved bills for the bill list (FR-016): newest first, one page at a time. */
  listBills(input: BillsListInput): { bills: IBill[]; total: number } {
    return new BillSearchRepository(this.db, this.ctx).list(input);
  }

  /** The bill numbers a restore lost, for the bill list (FR-013b). */
  listNumberGaps(): IRecordedNumberGap[] {
    return new NumberGapRepository(this.db, this.ctx).list();
  }

  getBill(id: string): { bill: IBill; lines: IBillLine[] } {
    const billWithLines = new BillRepository(this.db, this.ctx).get(id);
    if (!billWithLines) throw new CoreError("NOT_FOUND", "Bill not found");
    return billWithLines;
  }

  saveDraft(payload: unknown): void {
    new BillRepository(this.db, this.ctx).saveDraft(payload);
  }

  loadDraft(): unknown | null {
    return new BillRepository(this.db, this.ctx).loadDraft();
  }
}
