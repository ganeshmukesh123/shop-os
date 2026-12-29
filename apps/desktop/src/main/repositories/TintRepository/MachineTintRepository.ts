import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { IMachineLastPrice, ITintShade } from "@shopos/core";
import { brand } from "../../db/catalogueSchema";
import type { Handle } from "../../db/connection";
import { bill, billLine } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { tintFormula, tintShade } from "../../db/tintSchema";

export interface IShadeWithBrand {
  id: string;
  source: string;
  brandId: string | null;
  brandName: string | null;
  shadeCode: string;
  shadeName: string;
}

/** Machine-tinted paint lookups: brand join, last billed price, and formula presence (spec 020). */
export class MachineTintRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  findBrandById(brandId: string): { id: string; name: string } | null {
    const brandRow = this.databaseHandle
      .select({ id: brand.id, name: brand.name })
      .from(brand)
      .where(and(eq(brand.id, brandId), eq(brand.shopId, this.ctx.shopId)))
      .get();
    return brandRow ?? null;
  }

  getShadeWithBrand(shadeId: string): IShadeWithBrand | null {
    const row = this.databaseHandle
      .select({
        id: tintShade.id,
        source: tintShade.source,
        brandId: tintShade.brandId,
        brandName: brand.name,
        shadeCode: tintShade.shadeCode,
        shadeName: tintShade.shadeName,
      })
      .from(tintShade)
      .leftJoin(brand, eq(brand.id, tintShade.brandId))
      .where(and(eq(tintShade.id, shadeId), eq(tintShade.shopId, this.ctx.shopId)))
      .get();
    return row ?? null;
  }

  /** Latest non-cancelled bill line price for a shade + base variant pair (research D8). */
  findLastMachinePrice(shadeId: string, baseVariantId: string): IMachineLastPrice | null {
    const latestRow = this.databaseHandle
      .select({
        amountPaise: billLine.unitPricePaise,
        billDate: bill.businessDate,
      })
      .from(billLine)
      .innerJoin(bill, eq(bill.id, billLine.billId))
      .where(
        and(
          eq(bill.shopId, this.ctx.shopId),
          eq(bill.status, "posted"),
          eq(billLine.tintShadeId, shadeId),
          eq(billLine.variantId, baseVariantId),
        ),
      )
      .orderBy(desc(bill.billedAt), desc(sql`${bill}.rowid`), desc(billLine.lineNo))
      .limit(1)
      .get();
    return latestRow ?? null;
  }

  /** Attach brandName, lastAmountPaise (latest posted bill), and hasFormula in 3 batch queries. */
  enrichShades(shades: ITintShade[]): ITintShade[] {
    const isEmpty = shades.length === 0;
    if (isEmpty) {
      return [];
    }
    const shadeIds = shades.map((shade) => shade.id);
    const brandIds = [
      ...new Set(shades.flatMap((shade) => (shade.brandId ? [shade.brandId] : []))),
    ];
    const brandNameById = this.brandNames(brandIds);
    const lastPriceByShadeId = this.latestPricePerShade(shadeIds);
    const shadesWithFormula = this.formulaShadeIds(shadeIds);
    return shades.map((shade) => ({
      ...shade,
      brandName: shade.brandId ? (brandNameById.get(shade.brandId) ?? null) : null,
      lastAmountPaise: lastPriceByShadeId.get(shade.id) ?? null,
      hasFormula: shadesWithFormula.has(shade.id),
    }));
  }

  private brandNames(brandIds: readonly string[]): Map<string, string> {
    const hasBrandIds = brandIds.length > 0;
    if (!hasBrandIds) {
      return new Map();
    }
    const rows = this.databaseHandle
      .select({ id: brand.id, name: brand.name })
      .from(brand)
      .where(inArray(brand.id, [...brandIds]))
      .all();
    return new Map(rows.map((brandRow) => [brandRow.id, brandRow.name]));
  }

  private latestPricePerShade(shadeIds: readonly string[]): Map<string, number> {
    const rows = this.databaseHandle
      .select({
        shadeId: billLine.tintShadeId,
        amountPaise: billLine.unitPricePaise,
      })
      .from(billLine)
      .innerJoin(bill, eq(bill.id, billLine.billId))
      .where(
        and(
          eq(bill.shopId, this.ctx.shopId),
          eq(bill.status, "posted"),
          inArray(billLine.tintShadeId, [...shadeIds]),
        ),
      )
      .orderBy(desc(bill.billedAt), desc(sql`${bill}.rowid`), desc(billLine.lineNo))
      .all();
    const priceByShade = new Map<string, number>();
    for (const row of rows) {
      const { shadeId } = row;
      const hasNewShade = shadeId !== null && !priceByShade.has(shadeId);
      if (hasNewShade) {
        priceByShade.set(shadeId, row.amountPaise);
      }
    }
    return priceByShade;
  }

  private formulaShadeIds(shadeIds: readonly string[]): Set<string> {
    const rows = this.databaseHandle
      .selectDistinct({ shadeId: tintFormula.shadeId })
      .from(tintFormula)
      .where(
        and(eq(tintFormula.shopId, this.ctx.shopId), inArray(tintFormula.shadeId, [...shadeIds])),
      )
      .all();
    return new Set(rows.map((row) => row.shadeId));
  }
}
