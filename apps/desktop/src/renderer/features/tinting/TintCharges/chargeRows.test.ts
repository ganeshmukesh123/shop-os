import { toRowText, toRules } from "./chargeRows";

/** Spec 002 FR-015 (owner decision 1a): each charge keeps its own unit, so a 500 ml can is charged. */
describe("charge rows", () => {
  it("keeps a 500 ml rule's unit through the row and back", () => {
    const row = toRowText({ declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 });

    expect(toRules([row])).toEqual([
      { declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 },
    ]);
  });
});
