import { act, renderHook, waitFor } from "@testing-library/react";
import type { IBrand, ITintShade } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import type { IShadeSearch } from "../../../../../shared/hooks/useShadeSearch/types";
import { useShadeLibraryAdd } from "./useShadeLibraryAdd";

const BRANDS: readonly IBrand[] = [
  { id: "brand-ap", name: "Asian Paints" },
  { id: "brand-bg", name: "Berger" },
];

function createSearchStub(overrides: Partial<IShadeSearch> = {}): IShadeSearch {
  return {
    query: "",
    brandId: undefined,
    shades: [],
    error: null,
    isNoMatch: false,
    setQuery: vi.fn(),
    setBrandId: vi.fn(),
    remember: vi.fn(),
    ...overrides,
  };
}

describe("useShadeLibraryAdd (spec 020 US5)", () => {
  it("opens and cancels the inline add form", () => {
    const { result } = renderHook(() => useShadeLibraryAdd(createSearchStub(), BRANDS));

    act(() => result.current.toggleAdding());
    expect(result.current.isAdding).toBe(true);

    act(() => result.current.cancelAdding());
    expect(result.current.isAdding).toBe(false);
  });

  it("shows duplicate notice without refetching when duplicate belongs to another brand", () => {
    const fake = installFakeShopos({ "tint.shades.search": () => ({ shades: [] }) });
    const search = createSearchStub({ brandId: "brand-ap" });
    const { result } = renderHook(() => useShadeLibraryAdd(search, BRANDS));

    act(() =>
      result.current.handleAdded(
        { id: "bg-1", brandId: "brand-bg", brandName: "Berger", code: "5500", name: "Ocean" },
        "Shade already existed — selected Berger 5500.",
      ),
    );

    expect(result.current.notice).toBe("Shade already existed — selected Berger 5500.");
    expect(fake.calls).toHaveLength(0);
    expect(search.remember).not.toHaveBeenCalled();
  });

  it("ignores a stale duplicate refetch if the search filter changes before it settles", async () => {
    let resolveSearch!: (value: { shades: ITintShade[] }) => void;
    installFakeShopos({
      "tint.shades.search": () =>
        new Promise<{ shades: ITintShade[] }>((resolve) => {
          resolveSearch = resolve;
        }),
    });
    const remember = vi.fn();
    const { result, rerender } = renderHook(
      ({ brandId }: { brandId: string | undefined }) =>
        useShadeLibraryAdd(createSearchStub({ brandId, remember }), BRANDS),
      { initialProps: { brandId: undefined as string | undefined } },
    );

    act(() =>
      result.current.handleAdded(
        {
          id: "ap-1",
          brandId: "brand-ap",
          brandName: "Asian Paints",
          code: "7241",
          name: "Magnolia",
        },
        "Shade already existed — selected Asian Paints 7241.",
      ),
    );
    rerender({ brandId: "brand-bg" });

    await act(async () => {
      resolveSearch({
        shades: [{ id: "ap-1", shadeCode: "7241", shadeName: "Magnolia" } as ITintShade],
      });
    });

    expect(remember).not.toHaveBeenCalled();
  });

  it("swallows a failed duplicate refetch while keeping the duplicate notice visible", async () => {
    installFakeShopos({
      "tint.shades.search": () => {
        throw Object.assign(new Error("Read failed"), { code: "INTERNAL" });
      },
    });
    const search = createSearchStub();
    const { result } = renderHook(() => useShadeLibraryAdd(search, BRANDS));

    act(() =>
      result.current.handleAdded(
        { id: "ap-1", brandId: null, brandName: "Unknown Brand", code: "7241", name: "Magnolia" },
        "Shade already existed — selected Unknown Brand 7241.",
      ),
    );

    await waitFor(() =>
      expect(result.current.notice).toBe("Shade already existed — selected Unknown Brand 7241."),
    );
    expect(search.remember).not.toHaveBeenCalled();
  });
});
