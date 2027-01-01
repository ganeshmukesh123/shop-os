import { act, renderHook, waitFor } from "@testing-library/react";
import type { ITintShade, TintShadesSearchInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { useShadeSearch } from "./useShadeSearch";

/** Spec 002 T064, T066: the shade list matches what is typed now, never an older keystroke. */
const shadeNamed = (shadeName: string) => ({ id: shadeName, shadeName }) as unknown as ITintShade;

/** tint.shades.search answers only when the test says so, so replies can come back out of order. */
function installSlowSearch() {
  const replyByQuery = new Map<string, () => void>();
  const failByQuery = new Map<string, () => void>();
  installFakeShopos({
    "tint.shades.search": (input: TintShadesSearchInput) =>
      new Promise<{ shades: ITintShade[] }>((resolve, reject) => {
        replyByQuery.set(input.query, () => resolve({ shades: [shadeNamed(input.query)] }));
        failByQuery.set(input.query, () =>
          reject(
            Object.assign(new Error(`Search for ${input.query} failed`), { code: "INTERNAL" }),
          ),
        );
      }),
  });
  return { replyByQuery, failByQuery };
}

describe("useShadeSearch (spec 002 T064, T066)", () => {
  it("keeps the answer for 'sky' when the answer for 's' lands after it", async () => {
    const { replyByQuery } = installSlowSearch();
    const { result } = renderHook(() => useShadeSearch());

    act(() => result.current.setQuery("s"));
    await waitFor(() => expect(replyByQuery.has("s")).toBe(true));
    act(() => result.current.setQuery("sky"));
    await waitFor(() => expect(replyByQuery.has("sky")).toBe(true));
    expect(result.current.isNoMatch).toBe(false);
    await act(async () => replyByQuery.get("sky")!());
    await act(async () => replyByQuery.get("s")!());

    expect(result.current.shades.map((shade) => shade.shadeName)).toEqual(["sky"]);
  });

  it("keeps the answer for 'sky' when the search for 's' fails after it", async () => {
    const { replyByQuery, failByQuery } = installSlowSearch();
    const { result } = renderHook(() => useShadeSearch());

    act(() => result.current.setQuery("s"));
    await waitFor(() => expect(failByQuery.has("s")).toBe(true));
    act(() => result.current.setQuery("sky"));
    await waitFor(() => expect(replyByQuery.has("sky")).toBe(true));
    await act(async () => replyByQuery.get("sky")!());
    await act(async () => failByQuery.get("s")!());

    expect(result.current.shades.map((shade) => shade.shadeName)).toEqual(["sky"]);
    expect(result.current.error).toBeNull();
  });

  it("hides the failure for 's' once 'sky' is typed, while 'sky' is still on its way", async () => {
    const { replyByQuery, failByQuery } = installSlowSearch();
    const { result } = renderHook(() => useShadeSearch());
    act(() => result.current.setQuery("s"));
    await waitFor(() => expect(failByQuery.has("s")).toBe(true));
    await act(async () => failByQuery.get("s")!());
    expect(result.current.error).toBe("Search for s failed");

    act(() => result.current.setQuery("sky"));
    await waitFor(() => expect(replyByQuery.has("sky")).toBe(true));

    expect(result.current.error).toBeNull();
    expect(result.current.shades).toEqual([]);
  });

  it("looks nothing up for an empty box", () => {
    const fake = installFakeShopos({ "tint.shades.search": () => ({ shades: [] }) });
    renderHook(() => useShadeSearch());

    expect(fake.calls).toHaveLength(0);
  });

  it("ignores remembered shades from another brand when a brand filter is active", async () => {
    const asianShade = { id: "ap-1", shadeName: "Magnolia", brandId: "brand-ap" } as ITintShade;
    const bergerShade = { id: "bg-1", shadeName: "Coral", brandId: "brand-bg" } as ITintShade;
    installFakeShopos({
      "tint.shades.search": () => ({ shades: [asianShade] }),
    });
    const { result } = renderHook(() => useShadeSearch());

    act(() => result.current.setBrandId("brand-ap"));
    await waitFor(() => expect(result.current.shades).toEqual([asianShade]));

    act(() => result.current.remember(bergerShade));
    expect(result.current.shades).toEqual([asianShade]);

    act(() => result.current.remember({ ...asianShade, shadeName: "Magnolia Updated" }));
    expect(result.current.shades.map((shade) => shade.shadeName)).toEqual(["Magnolia Updated"]);
  });
});
