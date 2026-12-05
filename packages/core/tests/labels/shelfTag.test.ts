import { perUnitPricePaise } from "../../src/money";
import { shelfTagOf } from "../../src/labels/shelfTag";

/** Spec 002 T077 (FR-ITM-013): a shelf tag's price per litre or kg, from the declared quantity. */
describe("perUnitPricePaise (spec 002 T077)", () => {
  it("is the price per whole unit, rounded half up once", () => {
    expect(perUnitPricePaise(145_000, 4_000)).toBe(36_250);
    expect(perUnitPricePaise(10_000, 3_000)).toBe(3_333);
    expect(perUnitPricePaise(20_000, 3_000)).toBe(6_667);
  });

  it("prices a quantity in a smaller unit per larger unit in whole numbers (ml to litre)", () => {
    expect(perUnitPricePaise(10_000, 333_333, 1_000_000)).toBe(30_000);
    expect(perUnitPricePaise(5_000, 250, 1_000_000)).toBe(20_000_000);
  });
});

describe("shelfTagOf (spec 002 T077)", () => {
  it("gives Royale Pastel 4 L at ₹1,450.00 as ₹362.50 per litre, with its rack", () => {
    expect(
      shelfTagOf({
        name: "Royale Pastel 4 L",
        pricePaise: 145_000,
        declaredQtyMilli: 4_000,
        declaredUom: "litre",
        locationTag: "Rack B3",
      }),
    ).toEqual({
      name: "Royale Pastel 4 L",
      price: "₹1,450.00",
      unitPrice: "₹362.50 per litre",
      location: "Rack B3",
    });
  });

  it("works per litre from ml, and per kg", () => {
    const tag = (declaredQtyMilli: number, declaredUom: string) =>
      shelfTagOf({ name: "x", pricePaise: 9_000, declaredQtyMilli, declaredUom, locationTag: null })
        .unitPrice;

    expect(tag(500_000, "ml")).toBe("₹180.00 per litre");
    expect(tag(1_000, "kg")).toBe("₹90.00 per kg");
  });

  it("prices a can of 333.333 ml per litre without a fraction of a thousandth", () => {
    const tag = shelfTagOf({
      name: "Stainer",
      pricePaise: 10_000,
      declaredQtyMilli: 333_333,
      declaredUom: "ml",
      locationTag: null,
    });

    expect(tag.unitPrice).toBe("₹300.00 per litre");
  });

  it("shows no unit price without a declared quantity in litres or kg", () => {
    const tag = shelfTagOf({
      name: "Elbow",
      pricePaise: 4_500,
      declaredQtyMilli: null,
      declaredUom: null,
      locationTag: null,
    });

    expect(tag).toEqual({ name: "Elbow", price: "₹45.00", unitPrice: null, location: null });
  });
});
