import { act, renderHook, waitFor } from "@testing-library/react";
import {
  TINTING_SYSTEM_KEY,
  type IFamilyDetail,
  type IMachineLastPrice,
  type IVariant,
} from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import type { ISelectedShade } from "./types";
import { useTintDesk } from "./useTintDesk";

const APEX_4L = {
  id: "apex-4l",
  familyId: "apex",
  displayName: "Apex Ultima Base 1 4 L",
  axes: { base_type: "Base 1", pack_size: "4 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 120_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;

const APEX_1L = {
  ...APEX_4L,
  id: "apex-1l",
  displayName: "Apex Ultima Base 1 1 L",
  axes: { base_type: "Base 1", pack_size: "1 L" },
  sellingPricePaise: 35_000,
} as unknown as IVariant;

const SHADE_A: ISelectedShade = {
  id: "shade-7241",
  brandId: "brand-ap",
  brandName: "Asian Paints",
  code: "7241",
  name: "Magnolia Mist",
};

const SHADE_B: ISelectedShade = {
  id: "shade-8812",
  brandId: "brand-ap",
  brandName: "Asian Paints",
  code: "8812",
  name: "Ivory Dew",
};

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}

describe("useTintDesk: keyed amount and price hints on transitions", () => {
  it("clears the full can amount and hint when switching from Tinted can to Tint only with null lookup", async () => {
    installFakeShopos({
      "families.get": () => ({ variants: [APEX_4L, APEX_1L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": ({ baseVariantId }) =>
        baseVariantId === "apex-4l" ? { amountPaise: 145_000, billDate: "2026-12-20" } : null,
    });

    const { result } = renderHook(() => useTintDesk("apex"));
    await waitFor(() => expect(result.current.selectedPack?.id).toBe("apex-4l"));

    act(() => result.current.selectShade(SHADE_A));
    await waitFor(() => expect(result.current.amountText).toBe("1450.00"));
    expect(result.current.lastPrice?.amountPaise).toBe(145_000);

    act(() => result.current.changeMode("tint_only"));
    expect(result.current.amountText).toBe("");
    expect(result.current.amountPaise).toBeNull();
    expect(result.current.lastPrice).toBeNull();

    await waitFor(() => expect(result.current.mode).toBe("tint_only"));
    expect(result.current.amountText).toBe("");
    expect(result.current.amountPaise).toBeNull();
    expect(result.current.lastPrice).toBeNull();
  });

  it("clears stale amount and hint when switching pack or shade, and prefills only matching prices", async () => {
    installFakeShopos({
      "families.get": () => ({ variants: [APEX_4L, APEX_1L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": ({ shadeId, baseVariantId }) => {
        if (shadeId === SHADE_A.id && baseVariantId === "apex-4l") {
          return { amountPaise: 145_000, billDate: "2026-12-20" };
        }
        if (shadeId === SHADE_B.id && baseVariantId === "apex-1l") {
          return { amountPaise: 42_000, billDate: "2026-12-21" };
        }
        return null;
      },
    });

    const { result } = renderHook(() => useTintDesk("apex"));
    await waitFor(() => expect(result.current.selectedPack?.id).toBe("apex-4l"));

    act(() => result.current.selectShade(SHADE_A));
    await waitFor(() => expect(result.current.amountText).toBe("1450.00"));

    // Switch pack from 4 L to 1 L (missing lastPrice for SHADE_A + 1 L)
    act(() => result.current.setPackId("apex-1l"));
    expect(result.current.amountText).toBe("");
    expect(result.current.lastPrice).toBeNull();

    // Switch shade to SHADE_B on 1 L (has lastPrice ₹420.00)
    act(() => result.current.selectShade(SHADE_B));
    await waitFor(() => expect(result.current.amountText).toBe("420.00"));
    expect(result.current.lastPrice?.amountPaise).toBe(42_000);

    // Switch shade back to SHADE_A on 1 L (null lookup must not keep ₹420.00)
    act(() => result.current.selectShade(SHADE_A));
    expect(result.current.amountText).toBe("");
    expect(result.current.lastPrice).toBeNull();
  });

  it("does not overwrite fresh user input when a delayed lookup resolves, and ignores stale lookups", async () => {
    const delayedTintOnly = deferred<IMachineLastPrice | null>();
    const delayedCan = deferred<IMachineLastPrice | null>();

    installFakeShopos({
      "families.get": () => ({ variants: [APEX_4L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": ({ baseVariantId }) =>
        baseVariantId === TINTING_SYSTEM_KEY ? delayedTintOnly.promise : delayedCan.promise,
    });

    const { result } = renderHook(() => useTintDesk("apex"));
    await waitFor(() => expect(result.current.selectedPack?.id).toBe("apex-4l"));

    // Start lookup for apex-4l, then immediately switch to tint_only before apex-4l resolves
    act(() => result.current.selectShade(SHADE_A));
    act(() => result.current.changeMode("tint_only"));

    // User types fresh amount while tint_only lookup is still pending
    act(() => result.current.changeAmount("250"));
    expect(result.current.amountText).toBe("250");

    // Stale apex-4l lookup resolves late -> must be completely ignored
    await act(async () => {
      delayedCan.resolve({ amountPaise: 145_000, billDate: "2026-12-18" });
      await Promise.resolve();
    });
    expect(result.current.amountText).toBe("250");
    expect(result.current.lastPrice).toBeNull();

    // Active tint_only lookup resolves -> updates hint, keeps user's fresh "250"
    await act(async () => {
      delayedTintOnly.resolve({ amountPaise: 18_000, billDate: "2026-12-19" });
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.lastPrice?.amountPaise).toBe(18_000));
    expect(result.current.amountText).toBe("250");
  });

  it("handles brand list and last-price lookup failures cleanly", async () => {
    installFakeShopos({
      "families.get": () => ({ variants: [APEX_4L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => {
        throw new Error("Brands unavailable");
      },
      "tint.machine.lastPrice": () => {
        throw new Error("Price lookup failed");
      },
    });

    const { result } = renderHook(() => useTintDesk("apex"));
    await waitFor(() => expect(result.current.selectedPack?.id).toBe("apex-4l"));

    act(() => result.current.selectShade(SHADE_A));
    await waitFor(() => expect(result.current.brands).toEqual([]));
    expect(result.current.lastPrice).toBeNull();
    expect(result.current.amountText).toBe("");
  });

  it("preserves amount typed before shade selection completes, while still clearing on shade switches", async () => {
    installFakeShopos({
      "families.get": () => ({ variants: [APEX_4L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": () => null,
    });

    const { result } = renderHook(() => useTintDesk("apex"));
    await waitFor(() => expect(result.current.selectedPack?.id).toBe("apex-4l"));

    // User types amount while no shade is selected yet (e.g. inline shade creation still pending)
    act(() => result.current.changeAmount("1450"));
    expect(result.current.amountText).toBe("1450");

    // Delayed shade selection completes -> amount stays intact and submittable
    act(() => result.current.selectShade(SHADE_A));
    expect(result.current.amountText).toBe("1450");
    expect(result.current.amountPaise).toBe(145_000);

    // Switching from SHADE_A to SHADE_B still clears the amount
    act(() => result.current.selectShade(SHADE_B));
    expect(result.current.amountText).toBe("");
    expect(result.current.amountPaise).toBeNull();
  });
});
