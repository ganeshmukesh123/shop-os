import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { Handle } from "../../db/connection";
import { nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { itemBarcode, itemSearchName } from "../../db/variantDetailSchema";
import type { IMovedBarcode, IMovedSearchName, MovedCodeRow } from "./types";

const sameName = (first: string, second: string) => first.toLowerCase() === second.toLowerCase();

/** A variant's barcodes and search names, and moving them between variants (spec 002 D6, T045). */
export class VariantCodesRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  /**
   * Move `fromVariantId`'s barcodes and names that `toVariantId` does not already have (a code
   * exactly, a name ignoring case) to `toVariantId`. Colliding rows stay where they are. Returns the
   * moved rows in full, as they were, for the merge log.
   */
  moveNoncolliding(fromVariantId: string, toVariantId: string): MovedCodeRow[] {
    const survivorCodes = this.barcodesOf(toVariantId).map(({ code }) => code);
    const survivorNames = this.namesOf(toVariantId).map(({ name }) => name);
    const barcodes = this.barcodesOf(fromVariantId).filter(
      ({ code }) => !survivorCodes.includes(code),
    );
    const names = this.namesOf(fromVariantId).filter(
      ({ name }) => !survivorNames.some((survivorName) => sameName(survivorName, name)),
    );
    this.setOwner("item_barcode", barcodes, toVariantId);
    this.setOwner("item_search_name", names, toVariantId);
    return [...barcodes, ...names];
  }

  /**
   * A reversal: put each logged row back on its variant as it was. The survivor's copy of the same
   * code or name (under another id, after an edit replaced its list) is removed first; a row still
   * there under its id gets its original contents back (spec 002 data-model, merge and reversal).
   */
  restore(rows: readonly MovedCodeRow[], survivorId: string): void {
    rows.forEach((row) =>
      row.table === "item_barcode"
        ? this.restoreBarcode(row, survivorId)
        : this.restoreSearchName(row, survivorId),
    );
  }

  private restoreBarcode(row: IMovedBarcode, survivorId: string): void {
    this.databaseHandle
      .delete(itemBarcode)
      .where(
        and(
          eq(itemBarcode.variantId, survivorId),
          eq(itemBarcode.code, row.code),
          ne(itemBarcode.id, row.id),
        ),
      )
      .run();
    const contents = { variantId: row.variantId, code: row.code, source: row.source };
    this.databaseHandle
      .insert(itemBarcode)
      .values({ ...this.baseColumns(row.id), ...contents })
      .onConflictDoUpdate({ target: itemBarcode.id, set: { ...contents, updatedAt: nowMs() } })
      .run();
  }

  private restoreSearchName(row: IMovedSearchName, survivorId: string): void {
    this.databaseHandle
      .delete(itemSearchName)
      .where(
        and(
          eq(itemSearchName.variantId, survivorId),
          sql`${itemSearchName.name} = ${row.name} collate nocase`,
          ne(itemSearchName.id, row.id),
        ),
      )
      .run();
    const contents = {
      variantId: row.variantId,
      name: row.name,
      language: row.language,
      kind: row.kind,
    };
    this.databaseHandle
      .insert(itemSearchName)
      .values({ ...this.baseColumns(row.id), ...contents })
      .onConflictDoUpdate({ target: itemSearchName.id, set: { ...contents, updatedAt: nowMs() } })
      .run();
  }

  private baseColumns(rowId: string) {
    const now = nowMs();
    const { businessId, shopId } = this.ctx;
    return { id: rowId, businessId, shopId, createdAt: now, updatedAt: now };
  }

  private barcodesOf(variantId: string): IMovedBarcode[] {
    return this.databaseHandle
      .select({
        id: itemBarcode.id,
        variantId: itemBarcode.variantId,
        code: itemBarcode.code,
        source: itemBarcode.source,
      })
      .from(itemBarcode)
      .where(and(eq(itemBarcode.variantId, variantId), eq(itemBarcode.shopId, this.ctx.shopId)))
      .all()
      .map((barcode) => ({ table: "item_barcode", ...barcode }));
  }

  private namesOf(variantId: string): IMovedSearchName[] {
    return this.databaseHandle
      .select({
        id: itemSearchName.id,
        variantId: itemSearchName.variantId,
        name: itemSearchName.name,
        language: itemSearchName.language,
        kind: itemSearchName.kind,
      })
      .from(itemSearchName)
      .where(
        and(eq(itemSearchName.variantId, variantId), eq(itemSearchName.shopId, this.ctx.shopId)),
      )
      .all()
      .map((searchName) => ({ table: "item_search_name", ...searchName }));
  }

  private setOwner(
    table: MovedCodeRow["table"],
    rows: readonly { id: string }[],
    variantId: string,
  ): void {
    if (rows.length === 0) return;
    const target = table === "item_barcode" ? itemBarcode : itemSearchName;
    this.databaseHandle
      .update(target)
      .set({ variantId, updatedAt: nowMs() })
      .where(
        inArray(
          target.id,
          rows.map(({ id }) => id),
        ),
      )
      .run();
  }
}
