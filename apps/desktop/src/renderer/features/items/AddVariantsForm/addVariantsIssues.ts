import type { IFamilyDetail } from "@shopos/core";
import { previewRowIssues } from "../FamilyForm/useFamilyForm";
import type { IPreviewRow } from "../FamilyForm/useFamilyForm";

/**
 * The boxes a refused save found wrong, worked out from what is typed now so a mark clears as
 * soon as the box is fixed. Nothing is marked before a save has been refused (issue 269).
 */
export function addVariantsIssues(
  detail: IFamilyDetail | null,
  rows: readonly IPreviewRow[],
  isRefused: boolean,
) {
  const allowDecimal = detail?.variants[0]?.allowDecimal ?? false;
  return isRefused ? previewRowIssues(rows, allowDecimal) : {};
}
