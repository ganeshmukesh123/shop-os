import { screen } from "@testing-library/react";
import { installFakeShopos } from "../../../tests/helpers/fakeShopos";
import { SIDE_MENU_TEST_IDS } from "./SideMenu/constants";

describe("renderer entry (main.tsx)", () => {
  it("mounts the app into #root with the theme and toasts around it", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    installFakeShopos({
      "session.current": () => ({
        needsSetup: false,
        isLocked: false,
        user: { id: "user", role: "owner", name: "Owner" },
        accounts: [],
      }),
      "session.touch": () => ({ lockAtMs: Date.now() + 300000 }),
      "items.list": () => ({ items: [], total: 0 }),
      "bills.draft.load": () => ({ payload: null }),
      "settings.clockCheck": () => ({ warnings: [] }),
    });

    await import("./main");

    expect(await screen.findByTestId(SIDE_MENU_TEST_IDS.nav)).toBeTruthy();
    expect(document.querySelector(".radix-themes")).not.toBeNull();
  });
});
