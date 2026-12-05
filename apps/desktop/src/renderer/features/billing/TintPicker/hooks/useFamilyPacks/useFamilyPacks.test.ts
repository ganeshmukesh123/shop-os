import { renderHook, waitFor } from "@testing-library/react";
import type { IFamilyDetail, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useFamilyPacks } from "./useFamilyPacks";

const familyWith = (variants: IVariant[]) => ({ variants }) as unknown as IFamilyDetail;

/** Spec 002 T064: the desk offers only cans the shop still sells, and only this product's error. */
const can = (id: string, overrides: Partial<IVariant> = {}) =>
  ({ id, isActive: true, mergedIntoId: null, ...overrides }) as unknown as IVariant;

describe("useFamilyPacks (spec 002 T064)", () => {
  it("leaves out a switched-off can and a can merged into another", async () => {
    installFakeShopos({
      "families.get": () =>
        familyWith([
          can("pastel-4l"),
          can("pastel-1l", { isActive: false }),
          can("pastel-10l", { mergedIntoId: "pastel-4l" }),
        ]),
    });

    const { result } = renderHook(() => useFamilyPacks("royale"));

    await waitFor(() => expect(result.current.packs.map((pack) => pack.id)).toEqual(["pastel-4l"]));
  });

  it("drops Royale's error once Apcolite's cans load", async () => {
    installFakeShopos({
      "families.get": (input: { id: string }) => {
        if (input.id === "royale") {
          throw Object.assign(new Error("Royale could not be read"), { code: "INTERNAL" });
        }
        return familyWith([can("apcolite-4l")]);
      },
    });
    const { result, rerender } = renderHook(({ familyId }) => useFamilyPacks(familyId), {
      initialProps: { familyId: "royale" },
    });
    await waitFor(() => expect(result.current.loadError).toBe("Royale could not be read"));

    rerender({ familyId: "apcolite" });

    await waitFor(() =>
      expect(result.current.packs.map((pack) => pack.id)).toEqual(["apcolite-4l"]),
    );
    expect(result.current.loadError).toBeNull();
  });
});
