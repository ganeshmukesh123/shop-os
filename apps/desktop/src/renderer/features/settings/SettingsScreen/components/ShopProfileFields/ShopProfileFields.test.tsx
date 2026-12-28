import { useState } from "react";

import userEvent from "@testing-library/user-event";
import type { IShopProfile } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import type { NumberTemplateCheck } from "../../numberTemplateCheck";
import { ShopProfileFields } from "./ShopProfileFields";
import { PROFILE_TEXT_FIELD_TEST_IDS } from "../ProfileTextField/constants";
import { SHOP_PROFILE_FIELDS_TEST_IDS } from "./constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

const PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "",
  phone: "",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "",
  receiptWidth: "80mm",
  backupFolder: "",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
};

const GOOD_TEMPLATE: NumberTemplateCheck = { ok: true, example: "C1/26-27/000001" };

function Harness({ templateCheck = GOOD_TEMPLATE }: { templateCheck?: NumberTemplateCheck }) {
  const [profile, setProfile] = useState(PROFILE);
  return (
    <>
      <ShopProfileFields
        profile={profile}
        templateCheck={templateCheck}
        onChange={(patch) => setProfile({ ...profile, ...patch })}
      />
      <output data-testid="saved">{profile.name}</output>
    </>
  );
}

describe("ShopProfileFields", () => {
  it("shows the shop's details and an example number", () => {
    renderWithTheme(<Harness />);

    expect(
      (
        screen.getByTestIdWithLabel(
          PROFILE_TEXT_FIELD_TEST_IDS.input,
          "Shop name",
        ) as HTMLInputElement
      ).value,
    ).toBe("Prabhat Hardware");
    expect(
      screen.getByTestIdWithText(
        SHOP_PROFILE_FIELDS_TEST_IDS.previewExampleText,
        "C1/26-27/000001",
      ),
    ).toBeTruthy();
  });

  it("passes only the changed field up when the owner types", async () => {
    renderWithTheme(<Harness />);

    await userEvent.type(
      screen.getByTestIdWithLabel(PROFILE_TEXT_FIELD_TEST_IDS.input, "Shop name"),
      " Store",
    );

    expect(screen.getByTestId("saved").textContent).toBe("Prabhat Hardware Store");
  });

  it("shows why the number format is refused, in words, instead of an example", () => {
    renderWithTheme(
      <Harness templateCheck={{ ok: false, reason: "Template must contain {seq}" }} />,
    );

    expect(screen.getByTestId(SHOP_PROFILE_FIELDS_TEST_IDS.errorMessage).textContent).toContain(
      "Template must contain {seq}",
    );
    expect(
      screen.queryByTestIdWithText(
        SHOP_PROFILE_FIELDS_TEST_IDS.previewExampleText,
        "C1/26-27/000001",
      ),
    ).toBeNull();
  });
});
