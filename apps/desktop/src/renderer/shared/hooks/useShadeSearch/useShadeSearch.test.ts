import { act, renderHook, waitFor } from "@testing-library/react";
import type { ITintShade, TintShadesSearchInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { useShadeSearch } from "./useShadeSearch";

/** Spec 002 T064, T066: the shade list matches what is typed now, never an older keystroke. */
const shadeNamed = (shadeName: string) => ({ id: shadeName, shadeName }) as unknown as ITintShade;

/** tint.shades.search answers only when the test says so, so replies can come back out of order. */
function installSlowSearch() {
  const replyByQuery = new Map<string, () => void>();
  installFakeShopos({
    "tint.shades.search": (input: TintShadesSearchInput) =>
      new Promise<{ shades: ITintShade[] }>((resolve) => {
        replyByQuery.set(input.query, () => resolve({ shades: [shadeNamed(input.query)] }));
      }),
  });
  return replyByQuery;
}

describe("useShadeSearch (spec 002 T064, T066)", () => {
  it("keeps the answer for 'sky' when the answer for 's' lands after it", async () => {
    const replyByQuery = installSlowSearch();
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

  it("looks nothing up for an empty box", () => {
    const fake = installFakeShopos({ "tint.shades.search": () => ({ shades: [] }) });
    renderHook(() => useShadeSearch());

    expect(fake.calls).toHaveLength(0);
  });
});
