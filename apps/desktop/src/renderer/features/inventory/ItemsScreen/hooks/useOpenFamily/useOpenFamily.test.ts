import { act, renderHook } from "@testing-library/react";
import { useOpenFamily } from "./useOpenFamily";

/** Spec 021 T033: one family open at a time. */
describe("useOpenFamily", () => {
  it("opens, switches, folds, and resets on filter changes", () => {
    const { result, rerender } = renderHook((key: string) => useOpenFamily(key), {
      initialProps: "allActive|byFamily|",
    });
    act(() => result.current.toggleFamily("apex"));
    expect(result.current.openFamilyId).toBe("apex");
    act(() => result.current.toggleFamily("pipe"));
    expect(result.current.openFamilyId).toBe("pipe");
    act(() => result.current.toggleFamily("pipe"));
    expect(result.current.openFamilyId).toBeNull();
    act(() => result.current.toggleFamily("apex"));
    rerender("allActive|byFamily|pipe");
    expect(result.current.openFamilyId).toBeNull();
    rerender("allActive|byFamily|");
    expect(result.current.openFamilyId).toBeNull();
  });

  it("works with default filter key", () => {
    const { result } = renderHook(() => useOpenFamily());
    act(() => result.current.toggleFamily("apex"));
    expect(result.current.openFamilyId).toBe("apex");
  });
});
