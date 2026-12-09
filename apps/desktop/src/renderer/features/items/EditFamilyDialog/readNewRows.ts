import type { IFamilyEditNewItem } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import type { IPreviewRow } from "../FamilyForm/useFamilyForm";
import { HSN_PATTERN, readRow, type IReadRow } from "../FamilyForm/useFamilyForm/familyDraft";
import type { IRowProblem } from "./types";

const ROW_ERRORS = uiText.editFamily.rowErrors;

/** A new row's problems: the price is required, opening stock and HSN must read. */
function problemsOf({ row, pricePaise, openingQtyMilli, hsnCode }: IReadRow): IRowProblem[] {
  const isHsnWrong = hsnCode !== null && HSN_PATTERN.test(hsnCode) === false;
  return [
    ...(pricePaise === null ? [{ field: "pricePaise", message: ROW_ERRORS.priceInvalid }] : []),
    ...(openingQtyMilli === null
      ? [{ field: "openingQtyMilli", message: ROW_ERRORS.openingInvalid }]
      : []),
    ...(isHsnWrong ? [{ field: "hsnCode", message: ROW_ERRORS.hsnInvalid }] : []),
  ].map((problem) => ({ rowKey: row.axisSignature, ...problem }));
}

/** The new combinations as core's new items, with each row's problems (FR-014). */
export function readNewRows(rows: readonly IPreviewRow[], allowsDecimal: boolean) {
  const readRows = rows.map((row) => readRow(row, allowsDecimal));
  const newItems: IFamilyEditNewItem[] = readRows.map((readOne) => ({
    axes: readOne.row.axes,
    pricePaise: readOne.pricePaise ?? 0,
    openingQtyMilli: readOne.openingQtyMilli ?? 0,
    hsnCode: readOne.hsnCode,
  }));
  return { newItems, problems: readRows.flatMap(problemsOf) };
}
