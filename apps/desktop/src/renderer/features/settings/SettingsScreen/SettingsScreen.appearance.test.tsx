import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IShopProfile } from "@shopos/core";
import { ToastProvider } from "../../../shared/components/Toast";
import { SettingsScreen } from "./SettingsScreen";
import { ThemeProvider } from "../../../shared/theme/ThemeProvider";
import { THEME_STORAGE_KEY } from "../../../shared/theme/constants";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { THEME_PICKER_TEST_IDS } from "../../../shared/theme/ThemePicker/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

const SHOP_PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "Main road",
  phone: "9800000000",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "",
  receiptWidth: "80mm",
  backupFolder: "",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
};

function renderSettings() {
  installFakeShopos({
    "settings.get": () => SHOP_PROFILE,
    "backup.status": () => ({ lastOkAt: null, lastError: null, folder: "" }),
  });
  return render(
    <ThemeProvider>
      <ToastProvider>
        <SettingsScreen />
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("Settings screen: appearance (design guidelines 3.1)", () => {
  it("offers System, Light and Dark, with System chosen by default", async () => {
    renderSettings();

    const systemChoice = await screen.findByTestIdWithRole(THEME_PICKER_TEST_IDS.themeOption, {
      role: "radio",
      name: "System",
    });

    expect(systemChoice.getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getByTestIdWithRole(THEME_PICKER_TEST_IDS.themeOption, {
        role: "radio",
        name: "Light",
      }),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(THEME_PICKER_TEST_IDS.themeOption, {
        role: "radio",
        name: "Dark",
      }),
    ).toBeTruthy();
  });

  it("switches the whole app to dark and remembers it when Dark is chosen", async () => {
    renderSettings();

    await userEvent.click(
      await screen.findByTestIdWithRole(THEME_PICKER_TEST_IDS.themeOption, {
        role: "radio",
        name: "Dark",
      }),
    );

    expect(document.querySelector(".radix-themes")?.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });
});
