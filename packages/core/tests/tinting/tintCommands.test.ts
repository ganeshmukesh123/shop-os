import { tintMachineLastPriceInput, tintShadesAddInput } from "../../src/tinting/tintCommands";
import { billLineInput } from "../../src/types";

/** Spec 020 T012: Zod input contracts for machine-tinted paint commands. */
describe("Spec 020 tint & bill line command schemas (T012)", () => {
  it("validates tint.shades.add input with optional name", () => {
    expect(
      tintShadesAddInput.parse({ brandId: "brand-1", code: "7241", name: "Magnolia Mist" }),
    ).toEqual({ brandId: "brand-1", code: "7241", name: "Magnolia Mist" });
    expect(tintShadesAddInput.parse({ brandId: "brand-1", code: "7241" })).toEqual({
      brandId: "brand-1",
      code: "7241",
    });
    expect(tintShadesAddInput.safeParse({ brandId: "", code: "7241" }).success).toBe(false);
  });

  it("validates tint.machine.lastPrice input", () => {
    expect(tintMachineLastPriceInput.parse({ shadeId: "shade-1", baseVariantId: "var-1" })).toEqual(
      { shadeId: "shade-1", baseVariantId: "var-1" },
    );
    expect(
      tintMachineLastPriceInput.safeParse({ shadeId: "", baseVariantId: "var-1" }).success,
    ).toBe(false);
  });

  it("allows billLineInput with machineTint and rejects tint + machineTint together", () => {
    const baseLine = {
      itemId: "var-1",
      quantityMilli: 1_000,
      ratePaise: 145_000,
      lineDiscountPaise: 0,
    };

    expect(
      billLineInput.safeParse({ ...baseLine, machineTint: { shadeId: "shade-1" } }).success,
    ).toBe(true);

    const bothTints = billLineInput.safeParse({
      ...baseLine,
      tint: { formulaId: "formula-1" },
      machineTint: { shadeId: "shade-1" },
    });
    expect(bothTints.success).toBe(false);
  });
});
