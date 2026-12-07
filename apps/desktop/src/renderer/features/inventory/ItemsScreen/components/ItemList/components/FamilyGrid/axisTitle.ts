import { uiText } from "../../../../../../../shared/text/strings";

/** The side attribute's name for the grid's corner: "base_type" gives "Base paint". */
export function axisTitle(axisKey: string | undefined): string {
  const key = axisKey ?? "";
  const word = uiText.familyRow.axisWords[key]?.one ?? key;
  return word.charAt(0).toUpperCase() + word.slice(1);
}
