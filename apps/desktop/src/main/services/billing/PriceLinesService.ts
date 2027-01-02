import { and, asc, eq, inArray } from "drizzle-orm";
import {
  CoreError,
  billsPriceInput,
  evaluatePriceGuard,
  mrpCapPerBaseUnit,
  resolveUnitPrice,
  type BillsPriceInput,
  type IBillsPriceResult,
  type IPricedBatch,
  type IPricedBillLine,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { itemVariant } from "../../db/itemSchema";
import { party, partyPrice } from "../../db/partySchema";
import { itemBatch, itemPrice, priceTier } from "../../db/variantDetailSchema";
import { resolveLineItemId } from "../BillingService/machineTintLines";

/**
 * Pure read-only pricing engine for counter bills (spec 003 T024).
 * Resolves party > tier > retail (keeping manual prices), lists batches oldest first,
 * and evaluates MRP cap and cost guards without writing anything to the database.
 */
export class PriceLinesService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  priceLines(raw: BillsPriceInput): IBillsPriceResult {
    const input = billsPriceInput.parse(raw);
    const partyRow = input.partyId ? this.findParty(input.partyId) : null;
    const tierRow = this.resolveTier(input.tierCode ?? null, partyRow?.priceTierId ?? null);

    const partyPriceByVariant = partyRow
      ? this.loadPartyPrices(partyRow.id)
      : new Map<string, number>();

    const resolvedIds = input.lines.map((line) =>
      resolveLineItemId(this.db, this.ctx, line.itemId),
    );
    const uniqueVariantIds = [...new Set(resolvedIds)];

    const tierPriceByVariant =
      tierRow.isDefault === 0 && uniqueVariantIds.length > 0
        ? this.loadTierPrices(tierRow.id, uniqueVariantIds)
        : new Map<string, number>();

    const pricedLines: IPricedBillLine[] = input.lines.map((line, index) => {
      const variantId = resolvedIds[index]!;
      const variant = this.db
        .select()
        .from(itemVariant)
        .where(and(eq(itemVariant.id, variantId), eq(itemVariant.businessId, this.ctx.businessId)))
        .get();
      if (!variant) {
        throw new CoreError("NOT_FOUND", "Item not found");
      }

      const batches = this.loadBatchesOldestFirst(variantId);
      const selectedBatch = this.pickBatch(batches, line.batchId ?? null);

      const resolved = resolveUnitPrice({
        retailPricePaise: variant.sellingPricePaise,
        tierPricePaise: tierPriceByVariant.get(variantId) ?? null,
        partyPricePaise: partyPriceByVariant.get(variantId) ?? null,
        manualPricePaise: line.ratePaise ?? null,
        isManualPrice: line.isManualPrice,
      });

      const mrpCapPaise = selectedBatch ? selectedBatch.mrpCapPaise : null;
      const costPaise = selectedBatch?.landedCostPaise ?? variant.purchasePricePaise ?? null;
      const guard = evaluatePriceGuard({
        unitPricePaise: resolved.unitPricePaise,
        mrpCapPaise,
        costPaise,
      });

      return {
        itemId: line.itemId,
        unitPricePaise: resolved.unitPricePaise,
        priceSource: resolved.priceSource,
        mrpCapPaise,
        costPaise,
        guard: guard.status,
        selectedBatchId: selectedBatch?.id ?? null,
        batches,
      };
    });

    return {
      tierCode: tierRow.code,
      lines: pricedLines,
    };
  }

  private findParty(partyId: string) {
    const row = this.db
      .select({ id: party.id, priceTierId: party.priceTierId })
      .from(party)
      .where(and(eq(party.id, partyId), eq(party.businessId, this.ctx.businessId)))
      .get();
    if (!row) {
      throw new CoreError("NOT_FOUND", "Party not found");
    }
    return row;
  }

  private resolveTier(tierCode: string | null, partyTierId: string | null) {
    if (tierCode) {
      const byCode = this.db
        .select()
        .from(priceTier)
        .where(and(eq(priceTier.businessId, this.ctx.businessId), eq(priceTier.code, tierCode)))
        .get();
      if (!byCode) {
        throw new CoreError("NOT_FOUND", `Unknown price tier: ${tierCode}`);
      }
      return byCode;
    }
    if (partyTierId) {
      const byId = this.db
        .select()
        .from(priceTier)
        .where(and(eq(priceTier.businessId, this.ctx.businessId), eq(priceTier.id, partyTierId)))
        .get();
      if (byId) return byId;
    }
    const defaultTier = this.db
      .select()
      .from(priceTier)
      .where(and(eq(priceTier.businessId, this.ctx.businessId), eq(priceTier.isDefault, 1)))
      .get();
    if (!defaultTier) {
      throw new CoreError("INTERNAL", "Default price tier is missing");
    }
    return defaultTier;
  }

  private loadPartyPrices(partyId: string): Map<string, number> {
    const rows = this.db
      .select({ variantId: partyPrice.variantId, pricePaise: partyPrice.pricePaise })
      .from(partyPrice)
      .where(and(eq(partyPrice.partyId, partyId), eq(partyPrice.businessId, this.ctx.businessId)))
      .all();
    return new Map(rows.map((row) => [row.variantId, row.pricePaise]));
  }

  private loadTierPrices(tierId: string, variantIds: string[]): Map<string, number> {
    const rows = this.db
      .select({ variantId: itemPrice.variantId, pricePaise: itemPrice.pricePaise })
      .from(itemPrice)
      .where(
        and(
          eq(itemPrice.businessId, this.ctx.businessId),
          eq(itemPrice.tierId, tierId),
          inArray(itemPrice.variantId, variantIds),
        ),
      )
      .all();
    return new Map(rows.map((row) => [row.variantId, row.pricePaise]));
  }

  private loadBatchesOldestFirst(variantId: string): IPricedBatch[] {
    const rows = this.db
      .select()
      .from(itemBatch)
      .where(and(eq(itemBatch.variantId, variantId), eq(itemBatch.shopId, this.ctx.shopId)))
      .orderBy(asc(itemBatch.receivedAt), asc(itemBatch.id))
      .all();
    return rows.map((row) => ({
      id: row.id,
      batchCode: row.batchCode,
      mrpPaise: row.mrpPaise,
      mrpPackQtyMilli: row.mrpPackQtyMilli,
      mrpCapPaise: mrpCapPerBaseUnit(row.mrpPaise, row.mrpPackQtyMilli),
      landedCostPaise: row.landedCostPaise,
      receivedAt: row.receivedAt,
    }));
  }

  private pickBatch(batches: readonly IPricedBatch[], requestedBatchId: string | null) {
    if (requestedBatchId) {
      const match = batches.find((batch) => batch.id === requestedBatchId);
      if (!match) {
        throw new CoreError("NOT_FOUND", "Batch not found for item");
      }
      return match;
    }
    return batches[0] ?? null;
  }
}
