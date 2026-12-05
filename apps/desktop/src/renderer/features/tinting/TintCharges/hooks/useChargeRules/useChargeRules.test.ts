import { act, renderHook, waitFor } from "@testing-library/react";
import type { ITintChargeRow } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useChargeRules } from "./useChargeRules";

/** Spec 002 FR-015: the charges shown are from the latest load, never an older one that lands late. */
const rule = (chargePaise: number): ITintChargeRow => ({
  declaredQtyMilli: 4_000,
  declaredUom: "litre",
  chargePaise,
});

describe("useChargeRules (spec 002 FR-015)", () => {
  it("keeps Retry's ₹150 when the first load's ₹60 lands after it", async () => {
    const answers: ((rules: ITintChargeRow[]) => void)[] = [];
    installFakeShopos({
      "tint.charges.list": () =>
        new Promise<{ rules: ITintChargeRow[] }>((resolve) => {
          answers.push((rules) => resolve({ rules }));
        }),
    });
    const { result } = renderHook(() => useChargeRules());
    await waitFor(() => expect(answers).toHaveLength(1));
    act(() => result.current.retry());
    await waitFor(() => expect(answers).toHaveLength(2));

    await act(async () => answers[1]!([rule(15_000)]));
    await act(async () => answers[0]!([rule(6_000)]));

    expect(result.current.rows.map((row) => row.chargeText)).toEqual(["150.00"]);
    expect(result.current.isLocked).toBe(false);
  });
});
