import { act, renderHook } from "@testing-library/react";
import { useOpenFamily } from "./useOpenFamily";

/** Spec 021 T033: one family open at a time, at the item a search matched (SC-004). */
describe("useOpenFamily", () => {
  it("opens a family on its button and folds it on the second press", () => {
    const { result } = renderHook(() => useOpenFamily());

    act(() => result.current.toggleFamily("family-apex"));
    expect(result.current.openFamilyId).toBe("family-apex");
    expect(result.current.focusVariantId).toBeNull();

    act(() => result.current.toggleFamily("family-apex"));
    expect(result.current.openFamilyId).toBeNull();
  });

  it("keeps one family open: opening another folds the first", () => {
    const { result } = renderHook(() => useOpenFamily());

    act(() => result.current.toggleFamily("family-apex"));
    act(() => result.current.toggleFamily("family-pipe"));

    expect(result.current.openFamilyId).toBe("family-pipe");
  });

  it("opens a family at the item a search matched", () => {
    const { result } = renderHook(() => useOpenFamily());

    act(() => result.current.openAt("family-apex", "apx2-4"));

    expect(result.current).toMatchObject({
      openFamilyId: "family-apex",
      focusVariantId: "apx2-4",
    });
  });
});
