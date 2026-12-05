import { act, renderHook, waitFor } from "@testing-library/react";
import type {
  IFamilyDetail,
  ITintResolved,
  ITintShade,
  IVariant,
  TintResolveInput,
} from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useTintPicker } from "./useTintPicker";

/** Spec 002 T064 (FR-014): the desk shows the formula of the shade chosen last, never an older one. */
const PASTEL = { id: "pastel-4l", familyId: "royale", isActive: true } as unknown as IVariant;
const shadeOf = (id: string) => ({ id, shadeName: id }) as unknown as ITintShade;
const resolvedFor = (shadeId: string) =>
  ({
    baseVariant: PASTEL,
    formula: { id: `${shadeId}-v1`, shadeId, baseVariantId: "pastel-4l", version: 1, lines: [] },
    lines: [],
    unitPricePaise: 151_000,
    chargePaise: 6_000,
    costPaise: null,
  }) satisfies ITintResolved;

/** tint.resolve answers only when the test says so, so replies can come back out of order. */
function installSlowResolve() {
  const replyByShade = new Map<string, () => void>();
  installFakeShopos({
    "families.get": () => ({ variants: [PASTEL] }) as unknown as IFamilyDetail,
    "tint.resolve": (input: TintResolveInput) =>
      new Promise<ITintResolved>((resolve) => {
        replyByShade.set(input.shadeId, () => resolve(resolvedFor(input.shadeId)));
      }),
  });
  return replyByShade;
}

describe("useTintPicker (spec 002 T064)", () => {
  it("keeps Rose's formula when Sky's slower reply lands after it", async () => {
    const replyByShade = installSlowResolve();
    const { result } = renderHook(() => useTintPicker("royale"));
    await act(async () => void result.current.choose({ packId: "pastel-4l" }));

    await act(async () => void result.current.choose({ shade: shadeOf("sky") }));
    await act(async () => void result.current.choose({ shade: shadeOf("rose") }));
    await waitFor(() => expect(replyByShade.size).toBe(2));
    await act(async () => replyByShade.get("rose")!());
    await act(async () => replyByShade.get("sky")!());

    expect(result.current.choice.shade?.id).toBe("rose");
    expect(result.current.resolved?.formula.id).toBe("rose-v1");
  });
});
