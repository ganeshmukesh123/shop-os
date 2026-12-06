import { act, fireEvent, renderHook } from "@testing-library/react";
import { SIDE_MENU_STORAGE_KEY } from "./constants";
import { useMenuCollapsed } from "./useMenuCollapsed";

/** spec 019 data-model.md: key "shopos.sideMenu", values "collapsed" and "expanded", default expanded. */
describe("useMenuCollapsed (spec 019 US1, US3, US4)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("uses the key the data model names", () => {
    expect(SIDE_MENU_STORAGE_KEY).toBe("shopos.sideMenu");
  });

  it("starts expanded on a computer that never chose", () => {
    const { result } = renderHook(() => useMenuCollapsed());

    expect(result.current.isMenuCollapsed).toBe(false);
  });

  it("toggles both ways and saves each choice", () => {
    const { result } = renderHook(() => useMenuCollapsed());

    act(() => result.current.toggleMenu());
    expect(result.current.isMenuCollapsed).toBe(true);
    expect(window.localStorage.getItem(SIDE_MENU_STORAGE_KEY)).toBe("collapsed");
    act(() => result.current.toggleMenu());

    expect(result.current.isMenuCollapsed).toBe(false);
    expect(window.localStorage.getItem(SIDE_MENU_STORAGE_KEY)).toBe("expanded");
  });

  it("starts collapsed when that was saved", () => {
    window.localStorage.setItem(SIDE_MENU_STORAGE_KEY, "collapsed");

    const { result } = renderHook(() => useMenuCollapsed());

    expect(result.current.isMenuCollapsed).toBe(true);
  });

  it("starts expanded when the saved value is not one it knows", () => {
    window.localStorage.setItem(SIDE_MENU_STORAGE_KEY, "yes");

    const { result } = renderHook(() => useMenuCollapsed());

    expect(result.current.isMenuCollapsed).toBe(false);
  });

  it("starts expanded when the storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage is disabled");
    });

    const { result } = renderHook(() => useMenuCollapsed());

    expect(result.current.isMenuCollapsed).toBe(false);
  });

  it("still toggles when the choice cannot be saved", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is full");
    });
    const { result } = renderHook(() => useMenuCollapsed());

    act(() => result.current.toggleMenu());

    expect(result.current.isMenuCollapsed).toBe(true);
  });

  it.each([
    ["Ctrl + B", { key: "b", ctrlKey: true }],
    ["Cmd + B", { key: "b", metaKey: true }],
    ["Ctrl + Shift + B", { key: "B", ctrlKey: true, shiftKey: true }],
  ])("toggles on %s", (_shortcutName, keyOptions) => {
    const { result } = renderHook(() => useMenuCollapsed());

    act(() => {
      fireEvent.keyDown(window, keyOptions);
    });

    expect(result.current.isMenuCollapsed).toBe(true);
  });

  it("ignores B without Ctrl or Cmd, and Ctrl with another key", () => {
    const { result } = renderHook(() => useMenuCollapsed());

    act(() => {
      fireEvent.keyDown(window, { key: "b" });
      fireEvent.keyDown(window, { key: "n", ctrlKey: true });
    });

    expect(result.current.isMenuCollapsed).toBe(false);
  });

  it("stops listening when the app closes", () => {
    const { result, unmount } = renderHook(() => useMenuCollapsed());
    unmount();

    fireEvent.keyDown(window, { key: "b", ctrlKey: true });

    expect(result.current.isMenuCollapsed).toBe(false);
  });
});
