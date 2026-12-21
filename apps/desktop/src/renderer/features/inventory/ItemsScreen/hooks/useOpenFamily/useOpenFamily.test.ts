import { act, renderHook } from "@testing-library/react";
import { useOpenFamily } from "./useOpenFamily";

/** Spec 021 T033: one family open at a time, at the item a search matched (SC-004). */
describe("useOpenFamily", () => {
  it("opens, switches, folds, bumps focusSeq on repeated openAt, and resets on filter changes", () => {
    const { result, rerender } = renderHook((key: string) => useOpenFamily(key), {
      initialProps: "allActive|byFamily|",
    });
    act(() => result.current.toggleFamily("apex"));
    expect(result.current).toMatchObject({ openFamilyId: "apex", focusVariantId: null });
    act(() => result.current.toggleFamily("pipe"));
    expect(result.current.openFamilyId).toBe("pipe");
    act(() => result.current.toggleFamily("pipe"));
    expect(result.current.openFamilyId).toBeNull();
    act(() => result.current.openAt("apex", "apx2-4"));
    const firstSeq = result.current.focusSeq;
    act(() => result.current.openAt("apex", "apx2-4"));
    expect(result.current).toMatchObject({
      openFamilyId: "apex",
      focusVariantId: "apx2-4",
      focusSeq: firstSeq + 1,
    });
    rerender("allActive|byFamily|pipe");
    expect(result.current).toMatchObject({ openFamilyId: null, focusVariantId: null, focusSeq: 0 });
    rerender("allActive|byFamily|");
    expect(result.current.openFamilyId).toBeNull();
  });
});
