import type { IFamilyEditSummary } from "@shopos/core";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";

const SUMMARY = uiText.editFamily.summary;
const SEPARATOR = " · ";

const oneOrMany = (words: { one: string; many: string }, count: number) =>
  fillText(count === 1 ? words.one : words.many, { count });

/** The footer's words for core's counts: "1 price changed · 1 deactivated · 3 new" (FR-016). */
export function summaryText(summary: IFamilyEditSummary): string {
  const parts = [
    [summary.pricesChanged, oneOrMany(SUMMARY.pricesChanged, summary.pricesChanged)],
    [summary.deactivated, fillText(SUMMARY.deactivated, { count: summary.deactivated })],
    [summary.reactivated, fillText(SUMMARY.reactivated, { count: summary.reactivated })],
    [summary.newItems, fillText(SUMMARY.newItems, { count: summary.newItems })],
    [summary.otherChanges, oneOrMany(SUMMARY.otherChanges, summary.otherChanges)],
  ] as const;
  const shown = parts.filter(([count]) => count > 0).map(([, words]) => words);
  return summary.hasChanges ? shown.join(SEPARATOR) : SUMMARY.none;
}
