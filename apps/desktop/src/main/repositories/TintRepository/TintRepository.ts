import { and, asc, desc, eq, inArray, max, or, sql } from "drizzle-orm";
import type { ITintFormula, ITintFormulaLine, ITintShade } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { newId, nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { itemVariant } from "../../db/itemSchema";
import { tintFormula, tintFormulaLine, tintShade, tintShadePrice } from "../../db/tintSchema";

const SHADE_SEARCH_LIMIT = 50;

export type INewShade = Omit<ITintShade, "id">;

export interface IShadePrice {
  baseVariantId: string;
  pricePaise: number;
  mergedIntoId: string | null;
}

/** Shades, versioned formulas and tint charges (spec 002 T060, research D11). */
export class TintRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  private rowBase() {
    const now = nowMs();
    return {
      id: newId(),
      businessId: this.ctx.businessId,
      shopId: this.ctx.shopId,
      createdAt: now,
      updatedAt: now,
    };
  }

  insertShade(shade: INewShade): ITintShade {
    return this.databaseHandle
      .insert(tintShade)
      .values({ ...this.rowBase(), ...shade })
      .returning()
      .get() as ITintShade;
  }

  getShade(shadeId: string): ITintShade | null {
    const shadeRow = this.databaseHandle
      .select()
      .from(tintShade)
      .where(and(eq(tintShade.id, shadeId), eq(tintShade.shopId, this.ctx.shopId)))
      .get();
    return (shadeRow as ITintShade | undefined) ?? null;
  }

  /** The library shade of this brand and code, if the shop has one (OD-6). */
  findLibraryShade(brandId: string, shadeCode: string): ITintShade | null {
    const shadeRow = this.databaseHandle
      .select()
      .from(tintShade)
      .where(
        and(
          eq(tintShade.shopId, this.ctx.shopId),
          eq(tintShade.source, "library"),
          eq(tintShade.brandId, brandId),
          eq(tintShade.shadeCode, shadeCode),
        ),
      )
      .get();
    return (shadeRow as ITintShade | undefined) ?? null;
  }

  countCustomShades(): number {
    return this.databaseHandle
      .select({ id: tintShade.id })
      .from(tintShade)
      .where(and(eq(tintShade.shopId, this.ctx.shopId), eq(tintShade.source, "custom")))
      .all().length;
  }

  /** Shades whose name or code contains the query, ignoring case, by name. */
  searchShades(query: string, brandId?: string): ITintShade[] {
    const pattern = `%${query.toLowerCase().replace(/[\\%_]/g, (special) => `\\${special}`)}%`;
    return this.databaseHandle
      .select()
      .from(tintShade)
      .where(
        and(
          eq(tintShade.shopId, this.ctx.shopId),
          or(
            sql`lower(${tintShade.shadeName}) LIKE ${pattern} ESCAPE '\\'`,
            sql`lower(${tintShade.shadeCode}) LIKE ${pattern} ESCAPE '\\'`,
          ),
          ...(brandId ? [eq(tintShade.brandId, brandId)] : []),
        ),
      )
      .orderBy(asc(tintShade.shadeName))
      .limit(SHADE_SEARCH_LIMIT)
      .all() as ITintShade[];
  }

  /** Custom shades whose customer or site label contains the text, newest first. */
  customShadesFor(customerName?: string, siteLabel?: string): ITintShade[] {
    const containing = (text: string) =>
      `%${text.toLowerCase().replace(/[\\%_]/g, (special) => `\\${special}`)}%`;
    const labels = [
      ...(customerName
        ? [sql`lower(${tintShade.customerLabel}) LIKE ${containing(customerName)} ESCAPE '\\'`]
        : []),
      ...(siteLabel
        ? [sql`lower(${tintShade.siteLabel}) LIKE ${containing(siteLabel)} ESCAPE '\\'`]
        : []),
    ];
    if (labels.length === 0) return [];
    return this.databaseHandle
      .select()
      .from(tintShade)
      .where(
        and(eq(tintShade.shopId, this.ctx.shopId), eq(tintShade.source, "custom"), or(...labels)),
      )
      .orderBy(desc(tintShade.createdAt))
      .all() as ITintShade[];
  }

  /** Every version of the shade's formula for these base cans, with their colorant lines. */
  formulasFor(shadeId: string, baseVariantIds: readonly string[]): ITintFormula[] {
    if (baseVariantIds.length === 0) return [];
    const formulaRows = this.databaseHandle
      .select()
      .from(tintFormula)
      .where(
        and(
          eq(tintFormula.shadeId, shadeId),
          inArray(tintFormula.baseVariantId, [...baseVariantIds]),
          eq(tintFormula.shopId, this.ctx.shopId),
        ),
      )
      .all();
    const lineRows =
      formulaRows.length === 0
        ? []
        : this.databaseHandle
            .select()
            .from(tintFormulaLine)
            .where(
              inArray(
                tintFormulaLine.formulaId,
                formulaRows.map(({ id }) => id),
              ),
            )
            .orderBy(asc(tintFormulaLine.createdAt))
            .all();
    return formulaRows.map((formulaRow) => ({
      id: formulaRow.id,
      shadeId: formulaRow.shadeId,
      baseVariantId: formulaRow.baseVariantId,
      version: formulaRow.version,
      lines: lineRows
        .filter((lineRow) => lineRow.formulaId === formulaRow.id)
        .map(({ colorantVariantId, qtyMilli }) => ({ colorantVariantId, qtyMilli })),
    }));
  }

  /** One formula version with its lines, or null. */
  getFormula(formulaId: string): ITintFormula | null {
    const formulaRow = this.databaseHandle
      .select({ shadeId: tintFormula.shadeId, baseVariantId: tintFormula.baseVariantId })
      .from(tintFormula)
      .where(and(eq(tintFormula.id, formulaId), eq(tintFormula.shopId, this.ctx.shopId)))
      .get();
    if (!formulaRow) return null;
    return (
      this.formulasFor(formulaRow.shadeId, [formulaRow.baseVariantId]).find(
        (formula) => formula.id === formulaId,
      ) ?? null
    );
  }

  /** Every loaded price of a shade, one per base can, most recently saved first (FR-015). */
  shadePrices(shadeId: string): IShadePrice[] {
    return this.databaseHandle
      .select({
        baseVariantId: tintShadePrice.baseVariantId,
        pricePaise: tintShadePrice.pricePaise,
        mergedIntoId: itemVariant.mergedIntoId,
      })
      .from(tintShadePrice)
      .innerJoin(itemVariant, eq(itemVariant.id, tintShadePrice.baseVariantId))
      .where(and(eq(tintShadePrice.shadeId, shadeId), eq(tintShadePrice.shopId, this.ctx.shopId)))
      .orderBy(desc(tintShadePrice.updatedAt), desc(tintShadePrice.id))
      .all();
  }

  /** Every formula of a shade, for any base can. */
  formulasForShade(shadeId: string): ITintFormula[] {
    const baseIds = this.databaseHandle
      .selectDistinct({ baseVariantId: tintFormula.baseVariantId })
      .from(tintFormula)
      .where(and(eq(tintFormula.shadeId, shadeId), eq(tintFormula.shopId, this.ctx.shopId)))
      .all()
      .map(({ baseVariantId }) => baseVariantId);
    return this.formulasFor(shadeId, baseIds);
  }

  /** Every formula of a shade with the time it was saved (for the versions list). */
  formulasWithTimesForShade(shadeId: string): (ITintFormula & { createdAt: number })[] {
    const savedAt = new Map(
      this.databaseHandle
        .select({ id: tintFormula.id, createdAt: tintFormula.createdAt })
        .from(tintFormula)
        .where(eq(tintFormula.shadeId, shadeId))
        .all()
        .map(({ id, createdAt }) => [id, createdAt]),
    );
    return this.formulasForShade(shadeId).map((formula) => ({
      ...formula,
      createdAt: savedAt.get(formula.id) ?? 0,
    }));
  }

  highestVersion(shadeId: string, baseVariantId: string): number {
    const [found] = this.databaseHandle
      .select({ highest: max(tintFormula.version) })
      .from(tintFormula)
      .where(and(eq(tintFormula.shadeId, shadeId), eq(tintFormula.baseVariantId, baseVariantId)))
      .all();
    return found?.highest ?? 0;
  }

  insertFormula(formula: Omit<ITintFormula, "id">): ITintFormula {
    const formulaRow = this.databaseHandle
      .insert(tintFormula)
      .values({
        ...this.rowBase(),
        shadeId: formula.shadeId,
        baseVariantId: formula.baseVariantId,
        version: formula.version,
      })
      .returning()
      .get();
    this.databaseHandle
      .insert(tintFormulaLine)
      .values(
        formula.lines.map((line: ITintFormulaLine) => ({
          ...this.rowBase(),
          formulaId: formulaRow.id,
          ...line,
        })),
      )
      .run();
    return { ...formula, id: formulaRow.id };
  }
}
