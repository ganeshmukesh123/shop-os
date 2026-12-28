import { uiText } from "../../../../shared/text/strings";
import { familyFieldIssues, previewRowIssues } from "./familyIssues";
import type { IPreviewRow } from "./types";

const text = uiText.family;
const ALL_ROW_ERRORS = [text.priceInvalid, text.openingInvalid, text.hsnInvalid];

/** Issue 269: which box of which kept combination Save refuses. */
const row = (overrides: Partial<IPreviewRow>): IPreviewRow => ({
  axes: {},
  axisSignature: "size=1 in",
  displayName: "1 in",
  isChosen: true,
  priceText: "120",
  openingText: "",
  hsnText: "",
  ...overrides,
});

describe("previewRowIssues (issue 269)", () => {
  it("finds nothing wrong in a kept row with a price, and optional opening stock and HSN", () => {
    expect(
      previewRowIssues([row({ openingText: "10", hsnText: "3917" })], false, ALL_ROW_ERRORS),
    ).toEqual({});
  });

  it("leaves out a combination that is not kept, whatever is typed in it", () => {
    expect(
      previewRowIssues([row({ isChosen: false, priceText: "abc" })], false, ALL_ROW_ERRORS),
    ).toEqual({});
  });

  it.each([
    ["no price", { priceText: "" }, { isPriceInvalid: true }],
    ["a price that is not rupees", { priceText: "abc" }, { isPriceInvalid: true }],
    ["an opening stock that is not a number", { openingText: "ten" }, { isOpeningInvalid: true }],
    ["an HSN of three digits", { hsnText: "391" }, { isHsnInvalid: true }],
  ])("marks the box for %s", (_problem, overrides, expected) => {
    expect(previewRowIssues([row(overrides)], false, ALL_ROW_ERRORS)).toEqual({
      "size=1 in": expected,
    });
  });

  it("refuses a fraction of opening stock only for a whole-number unit", () => {
    const halfPiece = row({ openingText: "2.5" });

    expect(previewRowIssues([halfPiece], false, [text.openingInvalid])).toEqual({
      "size=1 in": { isOpeningInvalid: true },
    });
    expect(previewRowIssues([halfPiece], true, [text.openingInvalid])).toEqual({});
  });

  it("marks nothing when displayed errors are unrelated to row fields", () => {
    expect(
      previewRowIssues([row({ priceText: "", openingText: "ten", hsnText: "12" })], false, [
        "Preview failed: too many combinations",
      ]),
    ).toEqual({});
  });

  it("marks only the field kind whose message is displayed", () => {
    expect(
      previewRowIssues([row({ priceText: "", hsnText: "12" })], false, [text.priceInvalid]),
    ).toEqual({ "size=1 in": { isPriceInvalid: true } });
  });
});

describe("familyFieldIssues (issue 269)", () => {
  it("marks name and unit only when their matching error is displayed", () => {
    const emptyState = { name: "", unit: "", rows: [] };

    expect(familyFieldIssues(emptyState, ["Preview failed"])).toEqual({
      isNameInvalid: false,
      isUnitInvalid: false,
      rowIssues: {},
    });
    expect(familyFieldIssues(emptyState, [text.nameRequired, text.unitRequired])).toEqual({
      isNameInvalid: true,
      isUnitInvalid: true,
      rowIssues: {},
    });
  });
});
