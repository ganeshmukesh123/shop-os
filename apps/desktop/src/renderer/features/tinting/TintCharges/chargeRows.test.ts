import { chargeRowIssues, toRowText, toRules } from "./chargeRows";

/** Spec 002 FR-015 (owner decision 1a): each charge keeps its own unit, so a 500 ml can is charged. */
describe("charge rows", () => {
  it("keeps a 500 ml rule's unit through the row and back", () => {
    const row = toRowText({ declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 });

    expect(toRules([row])).toEqual([
      { declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 },
    ]);
  });
});

describe("chargeRowIssues (issue 269)", () => {
  const row = (sizeText: string, chargeText: string) => ({
    key: "row",
    sizeText,
    unit: "litre",
    chargeText,
  });

  it("finds nothing wrong in a pack size above 0 with a charge", () => {
    expect(chargeRowIssues(row("4", "60"))).toEqual({
      isSizeInvalid: false,
      isChargeInvalid: false,
    });
  });

  it.each([
    ["no size", row("", "60"), { isSizeInvalid: true, isChargeInvalid: false }],
    ["a size of 0", row("0", "60"), { isSizeInvalid: true, isChargeInvalid: false }],
    ["no charge", row("4", ""), { isSizeInvalid: false, isChargeInvalid: true }],
    [
      "a charge that is not rupees",
      row("4", "abc"),
      { isSizeInvalid: false, isChargeInvalid: true },
    ],
    ["both wrong", row("x", "y"), { isSizeInvalid: true, isChargeInvalid: true }],
  ])("marks the box for %s", (_problem, chargeRow, expected) => {
    expect(chargeRowIssues(chargeRow)).toEqual(expected);
  });
});
