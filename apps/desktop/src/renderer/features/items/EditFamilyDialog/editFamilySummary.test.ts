import type { IFamilyEditSummary } from "@shopos/core";
import { summaryText } from "./editFamilySummary";

/** Spec 021 T051: the change summary in the form's footer (FR-016). */
const counts = (change: Partial<IFamilyEditSummary>): IFamilyEditSummary => ({
  hasChanges: true,
  pricesChanged: 0,
  deactivated: 0,
  reactivated: 0,
  newItems: 0,
  otherChanges: 0,
  ...change,
});

describe("summaryText (spec 021 FR-016)", () => {
  it("joins the counts in the contract's words", () => {
    expect(summaryText(counts({ pricesChanged: 1, deactivated: 1, newItems: 3 }))).toBe(
      "1 price changed · 1 deactivated · 3 new",
    );
  });

  it("says many prices and other changes in the plural, and leaves out what is zero", () => {
    expect(summaryText(counts({ pricesChanged: 2, reactivated: 1, otherChanges: 2 }))).toBe(
      "2 prices changed · 1 reactivated · 2 other changes",
    );
  });

  it("says so when nothing changed", () => {
    expect(summaryText(counts({ hasChanges: false }))).toBe("No changes yet");
  });
});
