import userEvent from "@testing-library/user-event";
import type { IShopProfile } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { SettingsScreen } from "../../SettingsScreen";
import { ToastProvider } from "../../../../../shared/components/Toast";
import { BILL_SETTINGS_FIELDS_TEST_IDS } from "./constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../constants";
import { SHOP_PROFILE_FIELDS_TEST_IDS } from "../ShopProfileFields/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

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
  const fake = installFakeShopos({
    "settings.get": () => SHOP_PROFILE,
    "settings.update": (profile) => profile,
    "backup.status": () => ({ lastOkAt: null, lastError: null, folder: "" }),
  });
  renderWithTheme(
    <ToastProvider>
      <SettingsScreen />
    </ToastProvider>,
  );
  return fake;
}

const savedProfile = (calls: { commandName: string; input: unknown }[]) =>
  calls.find((call) => call.commandName === "settings.update")?.input as IShopProfile;

describe("the Settings screen's bill settings (task T080)", () => {
  it("shows the title, rounding, time zone and paper the shop has", async () => {
    renderSettings();

    expect(
      ((await screen.findByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.titleInput)) as HTMLInputElement)
        .value,
    ).toBe("Estimate");
    expect(
      (screen.getByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.timeZoneInput) as HTMLInputElement).value,
    ).toBe("Asia/Kolkata");
    expect(screen.getByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.roundOffSwitch)).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(BILL_SETTINGS_FIELDS_TEST_IDS.paperOption, {
        role: "radio",
        name: "A4 sheet",
      }),
    ).toBeTruthy();
  });

  it("saves a new title, rounding off and an A5 sheet, and keeps the other fields", async () => {
    const fake = renderSettings();
    const titleField = await screen.findByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.titleInput);

    await userEvent.clear(titleField);
    await userEvent.type(titleField, "Cash Memo");
    await userEvent.click(screen.getByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.roundOffSwitch));
    await userEvent.click(
      screen.getByTestIdWithRole(BILL_SETTINGS_FIELDS_TEST_IDS.paperOption, {
        role: "radio",
        name: "A5 sheet",
      }),
    );
    await userEvent.click(screen.getByTestId(SETTINGS_SCREEN_TEST_IDS.saveButton));

    expect(savedProfile(fake.calls)).toEqual({
      ...SHOP_PROFILE,
      docTitle: "Cash Memo",
      roundBillTotal: false,
      receiptWidth: "a5",
    });
  });

  it("does not let an unknown time zone be saved, and the number preview keeps working", async () => {
    const fake = renderSettings();
    const zoneField = await screen.findByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.timeZoneInput);

    await userEvent.clear(zoneField);
    await userEvent.type(zoneField, "Mars/Olympus");

    expect(
      (screen.getByTestId(SETTINGS_SCREEN_TEST_IDS.saveButton) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      screen.getByTestIdWithText(
        SHOP_PROFILE_FIELDS_TEST_IDS.previewText,
        /Next bill number will look like/,
      ),
    ).toBeTruthy();
    expect(fake.calls.some((call) => call.commandName === "settings.update")).toBe(false);
  });

  it("does not let a blank document title be saved", async () => {
    renderSettings();
    const titleField = await screen.findByTestId(BILL_SETTINGS_FIELDS_TEST_IDS.titleInput);

    await userEvent.clear(titleField);

    expect(
      (screen.getByTestId(SETTINGS_SCREEN_TEST_IDS.saveButton) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
