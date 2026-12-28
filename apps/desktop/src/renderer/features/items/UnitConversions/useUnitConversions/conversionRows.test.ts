import { uiText } from "../../../../shared/text/strings";
import { buildConversions, conversionRowIssues } from "./conversionRows";
import type { IConversionRow } from "./types";

/** Issue 269: which box of which row each refusal is about. */
const row = (key: string, uomCode: string, holdsText: string): IConversionRow => ({
  key,
  uomCode,
  holdsText,
});

describe("conversionRowIssues (issue 269)", () => {
  it("finds nothing wrong in a good list", () => {
    expect(conversionRowIssues([row("first", "roll", "90"), row("second", "box", "5")])).toEqual(
      {},
    );
  });

  it("marks the unit of a row that has none", () => {
    expect(conversionRowIssues([row("first", "", "90")])).toEqual({
      first: { isUnitInvalid: true },
    });
  });

  it("marks the quantity of a row with a unit but no quantity above 0", () => {
    expect(conversionRowIssues([row("first", "roll", ""), row("second", "box", "0")])).toEqual({
      first: { isHoldsInvalid: true },
      second: { isHoldsInvalid: true },
    });
  });

  it("marks the unit of every row that repeats a unit", () => {
    expect(
      conversionRowIssues([
        row("first", "roll", "90"),
        row("second", "box", "5"),
        row("third", "roll", "60"),
      ]),
    ).toEqual({ first: { isUnitInvalid: true }, third: { isUnitInvalid: true } });
  });

  it("does not report repeated units when two rows both have no unit chosen", () => {
    const draft = buildConversions([row("first", "", ""), row("second", "", "")]);
    expect(draft.errors).toEqual([uiText.family.units.unitRequired]);
    expect(draft.issues).toEqual({
      first: { isUnitInvalid: true },
      second: { isUnitInvalid: true },
    });
  });
});
