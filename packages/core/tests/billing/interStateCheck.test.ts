import { checkInterStateSale } from "../../src/billing/interStateCheck";

describe("checkInterStateSale (003 T012)", () => {
  it("refuses inter-state sale under composition and allows same-state or regular GST", () => {
    expect(
      checkInterStateSale({
        registrationType: "composition",
        homeStateCode: "27",
        placeOfSupplyStateCode: "27",
      }),
    ).toEqual({ isInterState: false });

    expect(() =>
      checkInterStateSale({
        registrationType: "composition",
        homeStateCode: "27",
        placeOfSupplyStateCode: "29",
      }),
    ).toThrowError(expect.objectContaining({ code: "INTER_STATE_UNDER_COMPOSITION" }));

    expect(
      checkInterStateSale({
        registrationType: "regular",
        homeStateCode: "27",
        placeOfSupplyStateCode: "29",
      }),
    ).toEqual({ isInterState: true });
  });
});
