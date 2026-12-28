import { defaultAllowsDecimal } from "@shopos/core";
import { uiText } from "../../../../shared/text/strings";
import { issuesOfReadRow, readRow } from "./familyDraft";
import type { IFamilyFieldIssues, IFamilyFormState, IPreviewRow, IPreviewRowIssues } from "./types";

/**
 * Which boxes of each kept combination Save refused, by row signature (issue 269).
 * Only marks a field kind when the matching error message is currently displayed.
 */
export function previewRowIssues(
  rows: readonly IPreviewRow[],
  allowDecimal: boolean,
  errors: readonly string[],
): Record<string, IPreviewRowIssues> {
  const text = uiText.family;
  const checkPrice = errors.includes(text.priceInvalid);
  const checkOpening = errors.includes(text.openingInvalid);
  const checkHsn = errors.includes(text.hsnInvalid);
  if (!checkPrice && !checkOpening && !checkHsn) return {};
  return Object.fromEntries(
    rows
      .filter((row) => row.isChosen)
      .flatMap((row) => {
        const raw = issuesOfReadRow(readRow(row, allowDecimal));
        const found: IPreviewRowIssues = {
          ...(checkPrice && raw.isPriceInvalid ? { isPriceInvalid: true } : {}),
          ...(checkOpening && raw.isOpeningInvalid ? { isOpeningInvalid: true } : {}),
          ...(checkHsn && raw.isHsnInvalid ? { isHsnInvalid: true } : {}),
        };
        return Object.keys(found).length > 0 ? [[row.axisSignature, found]] : [];
      }),
  );
}

/** Header and combination-row invalid marks derived from current inputs and displayed errors. */
export function familyFieldIssues(
  state: Pick<IFamilyFormState, "name" | "unit" | "rows">,
  errors: readonly string[],
): IFamilyFieldIssues {
  const text = uiText.family;
  return {
    isNameInvalid: errors.includes(text.nameRequired) && state.name.trim() === "",
    isUnitInvalid: errors.includes(text.unitRequired) && state.unit === "",
    rowIssues: previewRowIssues(state.rows, defaultAllowsDecimal(state.unit), errors),
  };
}
