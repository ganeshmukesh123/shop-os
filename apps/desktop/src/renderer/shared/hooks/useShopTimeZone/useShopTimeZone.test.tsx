import { renderHook, waitFor } from "@testing-library/react";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { useShopTimeZone } from "./useShopTimeZone";

/** Issue 269: dates are shown in the shop's own zone (001 FR-019a), the one in Settings. */
const settingsIn = (timeZone: string) => ({ "settings.get": () => ({ timeZone }) as never });

describe("useShopTimeZone (issue 269)", () => {
  it("is the default zone until the settings have loaded, then the shop's zone", async () => {
    installFakeShopos(settingsIn("America/New_York"));

    const { result } = renderHook(() => useShopTimeZone());

    expect(result.current).toBe("Asia/Kolkata");
    await waitFor(() => expect(result.current).toBe("America/New_York"));
  });

  it("keeps the default zone when the saved zone is not a real one", async () => {
    const fake = installFakeShopos(settingsIn("Mars/Olympus"));

    const { result } = renderHook(() => useShopTimeZone());

    await waitFor(() => expect(fake.calls).toHaveLength(1));
    expect(result.current).toBe("Asia/Kolkata");
  });

  it("keeps the default zone when the settings cannot be read", async () => {
    const fake = installFakeShopos({
      "settings.get": () => {
        throw new Error("The database is busy.");
      },
    });

    const { result } = renderHook(() => useShopTimeZone());

    await waitFor(() => expect(fake.calls).toHaveLength(1));
    expect(result.current).toBe("Asia/Kolkata");
  });
});
