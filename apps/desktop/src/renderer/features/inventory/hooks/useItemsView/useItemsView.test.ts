import { act, renderHook } from "@testing-library/react";
import { ITEMS_VIEW_STORAGE_KEY } from "./constants";
import { useItemsView } from "./useItemsView";

/** Spec 021 T029 (contracts/items-screen.md Storage, research D7). */
afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("useItemsView", () => {
  it("starts By family when nothing is saved", () => {
    const { result } = renderHook(() => useItemsView());

    expect(result.current.view).toBe("byFamily");
  });

  it("reads Flat list when it was saved", () => {
    window.localStorage.setItem(ITEMS_VIEW_STORAGE_KEY, "flat");

    const { result } = renderHook(() => useItemsView());

    expect(result.current.view).toBe("flat");
  });

  it("reads any other saved value as By family", () => {
    window.localStorage.setItem(ITEMS_VIEW_STORAGE_KEY, "grid");

    const { result } = renderHook(() => useItemsView());

    expect(result.current.view).toBe("byFamily");
  });

  it("reads By family when the storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });

    const { result } = renderHook(() => useItemsView());

    expect(result.current.view).toBe("byFamily");
  });

  it("saves each change", () => {
    const { result } = renderHook(() => useItemsView());

    act(() => result.current.chooseView("flat"));

    expect(window.localStorage.getItem(ITEMS_VIEW_STORAGE_KEY)).toBe("flat");
  });

  it("still changes the view when saving fails", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
    const { result } = renderHook(() => useItemsView());

    act(() => result.current.chooseView("flat"));

    expect(result.current.view).toBe("flat");
  });
});
