import { HSN_PATTERN, readRow } from "./familyDraft";
import type { IPreviewRow, IPreviewRowIssues } from "./types";

/** Which boxes of each kept combination Save refuses, by the row's signature (issue 269). */
export function previewRowIssues(
  rows: readonly IPreviewRow[],
  allowDecimal: boolean,
): Record<string, IPreviewRowIssues> {
  return Object.fromEntries(
    rows
      .filter((row) => row.isChosen)
      .flatMap((row) => {
        const { pricePaise, openingQtyMilli, hsnCode } = readRow(row, allowDecimal);
        const found: IPreviewRowIssues = {
          ...(pricePaise === null ? { isPriceInvalid: true } : {}),
          ...(openingQtyMilli === null ? { isOpeningInvalid: true } : {}),
          ...(hsnCode !== null && !HSN_PATTERN.test(hsnCode) ? { isHsnInvalid: true } : {}),
        };
        return Object.keys(found).length > 0 ? [[row.axisSignature, found]] : [];
      }),
  );
}
