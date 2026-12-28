import { act, renderHook } from "@testing-library/react";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { useShopTimeZone } from "./useShopTimeZone";

/** Issue 269: dates are shown in the shop's own zone (001 FR-019a), the one in Settings. */
function deferredSettings() {
  let resolveSettings!: (profile: { timeZone: string }) => void;
  let rejectSettings!: (reason: Error) => void;
  installFakeShopos({
    "settings.get": () =>
      new Promise<{ timeZone: string }>((resolve, reject) => {
        resolveSettings = resolve;
        rejectSettings = reject;
      }) as never,
  });
  return {
    resolve: (timeZone: string) => resolveSettings({ timeZone }),
    reject: (reason: Error) => rejectSettings(reason),
  };
}

describe("useShopTimeZone (issue 269)", () => {
  it("is the default zone until the settings have loaded, then the shop's zone", async () => {
    const settings = deferredSettings();

    const { result } = renderHook(() => useShopTimeZone());

    expect(result.current).toBe("Asia/Kolkata");
    await act(async () => {
      settings.resolve("America/New_York");
    });
    expect(result.current).toBe("America/New_York");
  });

  it("keeps the default zone and warns when the saved zone is not a real one", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const settings = deferredSettings();

    const { result } = renderHook(() => useShopTimeZone());
    await act(async () => {
      settings.resolve("Mars/Olympus");
    });

    expect(result.current).toBe("Asia/Kolkata");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Mars/Olympus"));
    warn.mockRestore();
  });

  it("keeps the default zone when the settings cannot be read", async () => {
    const settings = deferredSettings();

    const { result } = renderHook(() => useShopTimeZone());
    await act(async () => {
      settings.reject(new Error("The database is busy."));
    });

    expect(result.current).toBe("Asia/Kolkata");
  });

  it("ignores a late settings response after unmount", async () => {
    const settings = deferredSettings();

    const { result, unmount } = renderHook(() => useShopTimeZone());
    unmount();
    await act(async () => {
      settings.resolve("America/New_York");
    });

    expect(result.current).toBe("Asia/Kolkata");
  });
});
