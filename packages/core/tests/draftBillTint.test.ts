import { evaluateDraft, type IDraftLine } from "../src/draftBill";

/** Spec 002 T064: a tinted can on the bill being made is sent with its tint to bills.save. */
const SKY_BLUE_CAN: IDraftLine = {
  key: "line-1",
  itemId: "royale-pastel-4l",
  name: "Royale Pastel 4 L",
  unit: "pcs",
  allowsDecimal: false,
  qty: "2",
  rate: "1510",
  disc: "",
  discMode: "rupees",
  tint: { formulaId: "sky-v1" },
  tintLabel: "Sky Blue: Blue 12.5 ml, Black 0.75 ml",
};

describe("evaluateDraft with a tinted can (spec 002 T064)", () => {
  it("sends the tint with the line and prices it at the rate shown", () => {
    const evaluation = evaluateDraft({
      lines: [SKY_BLUE_CAN],
      billDisc: "",
      billDiscMode: "rupees",
    });

    expect(evaluation.input).toEqual([
      {
        itemId: "royale-pastel-4l",
        quantityMilli: 2_000,
        ratePaise: 151_000,
        lineDiscountPaise: 0,
        tint: { formulaId: "sky-v1" },
      },
    ]);
    expect(evaluation.grandTotalPaise).toBe(302_000);
  });

  it("sends a repeat by its source line", () => {
    const repeat = { ...SKY_BLUE_CAN, qty: "1", tint: { sourceBillLineId: "line-earlier" } };

    expect(
      evaluateDraft({ lines: [repeat], billDisc: "", billDiscMode: "rupees" }).input?.[0]?.tint,
    ).toEqual({
      sourceBillLineId: "line-earlier",
    });
  });

  it("sends machineTint with the line and refuses a ₹0 machine amount (spec 020)", () => {
    const machineLine: IDraftLine = {
      key: "line-2",
      itemId: "apex-4l",
      name: "Apex Ultima Base 1 4 L",
      unit: "pcs",
      allowsDecimal: false,
      qty: "2",
      rate: "1450",
      disc: "",
      discMode: "rupees",
      machineTint: { shadeId: "shade-7241" },
      tintLabel: "Asian Paints 7241 — Magnolia Mist · Non-returnable",
    };

    const okEval = evaluateDraft({ lines: [machineLine], billDisc: "", billDiscMode: "rupees" });
    expect(okEval.valid).toBe(true);
    expect(okEval.input?.[0]?.machineTint).toEqual({ shadeId: "shade-7241" });
    expect(okEval.grandTotalPaise).toBe(290_000);

    const zeroEval = evaluateDraft({
      lines: [{ ...machineLine, rate: "0" }],
      billDisc: "",
      billDiscMode: "rupees",
    });
    expect(zeroEval.valid).toBe(false);
    expect(zeroEval.lines[0]?.errorField).toBe("rate");
  });
});
