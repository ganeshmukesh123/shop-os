import { act, renderHook, waitFor } from "@testing-library/react";
import type { ITintRepeat, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useRepeatShades } from "./useRepeatShades";

/** Spec 002 T065 (FR-016): the repeat list recovers after an error, and ignores an old answer. */
const PASTEL = {
  id: "pastel-4l",
  familyId: "royale",
  displayName: "Royale Pastel 4 L",
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 145_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;
const SKY = {
  shade: { id: "sky", shadeCode: "C-0001", shadeName: "Sky Blue", source: "custom" },
  formula: { id: "sky-v1", shadeId: "sky", baseVariantId: "pastel-4l", version: 1, lines: [] },
  lastBilledAt: null,
  baseVariant: PASTEL,
  sourceBillLineId: "line-earlier",
  lines: [{ colorantVariantId: "blue", qtyMilli: 12_500, name: "Blue" }],
} as unknown as ITintRepeat;

const failure = (message: string) => Object.assign(new Error(message), { code: "INTERNAL" });

describe("useRepeatShades (spec 002 T065)", () => {
  it("adds Sky Blue once at ₹1,510 when a failed tap is tried again, and clears the error", async () => {
    let isFirstTry = true;
    installFakeShopos({
      "tint.repeat.list": () => ({ shades: [SKY] }),
      "tint.resolve": () => {
        if (isFirstTry) {
          isFirstTry = false;
          throw failure("The tint charges could not be read.");
        }
        return { unitPricePaise: 151_000 } as never;
      },
    });
    const onAdd = vi.fn();
    const { result } = renderHook(() => useRepeatShades("sharma", onAdd));
    await waitFor(() => expect(result.current.repeats).toHaveLength(1));

    await act(() => result.current.add(SKY));
    expect(result.current.error).toBe("The tint charges could not be read.");
    await act(() => result.current.add(SKY));

    expect(result.current.error).toBeNull();
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![1]).toMatchObject({ ratePaise: 151_000 });
  });

  it("clears the error when the name changes and the new list loads", async () => {
    installFakeShopos({
      "tint.repeat.list": (input) => {
        if (input.customerName === "sharma") throw failure("The database is busy.");
        return { shades: [SKY] };
      },
    });
    const { result, rerender } = renderHook(({ name }) => useRepeatShades(name, vi.fn()), {
      initialProps: { name: "sharma" },
    });
    await waitFor(() => expect(result.current.error).toBe("The database is busy."));

    rerender({ name: "sharma ji" });

    await waitFor(() => expect(result.current.repeats).toHaveLength(1));
    expect(result.current.error).toBeNull();
  });

  it("ignores a failure for an older name that lands after the newer list", async () => {
    let failOldName = () => {};
    installFakeShopos({
      "tint.repeat.list": (input) =>
        input.customerName === "sharma"
          ? new Promise<{ shades: ITintRepeat[] }>((_resolve, reject) => {
              failOldName = () => reject(failure("The database is busy."));
            })
          : { shades: [SKY] },
    });
    const { result, rerender } = renderHook(({ name }) => useRepeatShades(name, vi.fn()), {
      initialProps: { name: "sharma" },
    });
    rerender({ name: "sharma ji" });
    await waitFor(() => expect(result.current.repeats).toHaveLength(1));

    await act(async () => failOldName());

    expect(result.current.error).toBeNull();
    expect(result.current.repeats).toHaveLength(1);
  });
});
