import { act, renderHook } from "@testing-library/react";
import { ITEMS_VIEW_STORAGE_KEY } from "./constants";
import { useItemsView } from "./useItemsView";

/** Spec 021 T029 (contracts/items-screen.md Storage, research D7). */
afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("useItemsView", () => {
  it("defaults to By family for missing, unknown, or unreadable storage, and saves changes", () => {
    expect(renderHook(() => useItemsView()).result.current.view).toBe("byFamily");
    window.localStorage.setItem(ITEMS_VIEW_STORAGE_KEY, "flat");
    expect(renderHook(() => useItemsView()).result.current.view).toBe("flat");
    window.localStorage.setItem(ITEMS_VIEW_STORAGE_KEY, "grid");
    expect(renderHook(() => useItemsView()).result.current.view).toBe("byFamily");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });
    expect(renderHook(() => useItemsView()).result.current.view).toBe("byFamily");
    vi.restoreAllMocks();
    const first = renderHook(() => useItemsView());
    act(() => first.result.current.chooseView("flat"));
    expect(window.localStorage.getItem(ITEMS_VIEW_STORAGE_KEY)).toBe("flat");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
    const second = renderHook(() => useItemsView());
    act(() => second.result.current.chooseView("byFamily"));
    expect(second.result.current.view).toBe("byFamily");
  });
});
