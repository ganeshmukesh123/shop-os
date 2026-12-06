import { screen } from "@testing-library/react";
import { installFakeShopos } from "../../../tests/helpers/fakeShopos";
import { APP_TEST_IDS } from "./App/constants";

describe("renderer entry (main.tsx)", () => {
  it("mounts the app into #root with the theme and toasts around it", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    installFakeShopos({
      "items.list": () => ({ items: [], total: 0 }),
      "bills.draft.load": () => ({ payload: null }),
      "settings.clockCheck": () => ({ warnings: [] }),
    });

    await import("./main");

    expect(await screen.findByTestId(APP_TEST_IDS.mainNav)).toBeTruthy();
    expect(document.querySelector(".radix-themes")).not.toBeNull();
  });
});
