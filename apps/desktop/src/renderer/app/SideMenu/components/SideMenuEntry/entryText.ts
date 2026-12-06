import { fillText } from "../../../../shared/text/fillText";
import { uiText } from "../../../../shared/text/strings";
import { MAX_SHOWN_COUNT } from "./constants";

/** The count in words, as the expanded menu shows it: "3 Needs correction". */
export const describeCount = (count: number) => `${count} ${uiText.items.needsCorrection}`;

/** The entry's name for screen readers and its tooltip: "Items", or "Items, 3 Needs correction". */
export function describeEntry(label: string, count: number): string {
  const hasCount = count > 0;
  return hasCount
    ? fillText(uiText.nav.withCount, { screen: label, count: describeCount(count) })
    : label;
}

/** The count as the rail shows it: "3", or "99+" above 99. */
export function shortCount(count: number): string {
  const isOverMax = count > MAX_SHOWN_COUNT;
  return isOverMax ? `${MAX_SHOWN_COUNT}+` : String(count);
}
