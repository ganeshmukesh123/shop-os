import { asc, inArray, sql } from "drizzle-orm";
import type { IBillLine } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { billLine } from "../../db/schema";
import { billLineTint } from "../../db/tintSchema";

export type ColorantsByLine = Map<string, { name: string; qtyMilli: number }[]>;

/** The saved colorants of these bill lines, per line, in the order they were saved (T067). */
export function colorantsOfLines(handle: Handle, lineIds: readonly string[]): ColorantsByLine {
  const colorantsOf: ColorantsByLine = new Map();
  if (lineIds.length === 0) return colorantsOf;
  handle
    .select({
      billLineId: billLineTint.billLineId,
      name: billLineTint.colorantNameSnapshot,
      qtyMilli: billLineTint.qtyMilli,
    })
    .from(billLineTint)
    .where(inArray(billLineTint.billLineId, [...lineIds]))
    .orderBy(asc(billLineTint.createdAt), asc(sql`rowid`))
    .all()
    .forEach(({ billLineId, name, qtyMilli }) =>
      colorantsOf.set(billLineId, [...(colorantsOf.get(billLineId) ?? []), { name, qtyMilli }]),
    );
  return colorantsOf;
}

import type { INewLine } from "./BillRepository.types";

/** Optional unit, pricing, formula-tint, and machine-tint columns written on bill_line insert. */
export const optionalLineFields = (newLine: INewLine) => ({
  enteredUom: newLine.enteredUom ?? null,
  qtyEnteredMilli: newLine.qtyEnteredMilli ?? null,
  tintFormulaId: newLine.tintFormulaId ?? null,
  tintChargePaise: newLine.tintChargePaise ?? null,
  costPaise: newLine.costPaise ?? null,
  isReturnable: newLine.isReturnable === false ? 0 : 1,
  billDiscountSharePaise: newLine.billDiscountSharePaise ?? 0,
  batchId: newLine.batchId ?? null,
  mrpCapPaise: newLine.mrpCapPaise ?? null,
  isManualPrice: newLine.isManualPrice ? 1 : 0,
  approvalId: newLine.approvalId ?? null,
  quotationLineId: newLine.quotationLineId ?? null,
});

export const machineTintFields = (newLine: INewLine) => ({
  tintShadeId: newLine.tintShadeId ?? null,
  tintShadeBrand: newLine.tintShadeBrand ?? null,
  tintShadeCode: newLine.tintShadeCode ?? null,
  tintShadeName: newLine.tintShadeName ?? null,
});

/** A tinted line carries its colorants per can (spec 002 T067); an ordinary one is unchanged. */
export const withTint = (
  line: IBillLine,
  lineRow: typeof billLine.$inferSelect,
  colorantsOf: ColorantsByLine,
): IBillLine =>
  lineRow.tintFormulaId
    ? { ...line, tint: { colorants: colorantsOf.get(lineRow.id) ?? [] } }
    : line;
