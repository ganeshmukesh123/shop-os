import userEvent from "@testing-library/user-event";
import { seedPermissions, type IRoleDetail, type IShopProfile, type RoleCode } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { ROLES_TEST_IDS as TEST_IDS } from "./constants";
import { RolesScreen } from "./RolesScreen";

const ROLE_LABELS: Record<RoleCode, string> = {
  owner: "Owner",
  manager: "Manager",
  counter: "Counter",
  godown: "Godown",
  accountant: "Accountant",
};

const SEEDED_DISCOUNT_BP: Record<RoleCode, number | null> = {
  owner: null,
  manager: 1000,
  counter: 300,
  godown: null,
  accountant: null,
};

function buildSeededRoles(): IRoleDetail[] {
  return (["owner", "manager", "counter", "godown", "accountant"] as const).map((code) => ({
    role: {
      id: `role-${code}`,
      code,
      label: ROLE_LABELS[code],
      discountLimitBp: SEEDED_DISCOUNT_BP[code],
      discountLimitPaise: null,
    },
    permissions: Array.from(seedPermissions(code, 0).entries()).map(([permission, rule]) => ({
      permission,
      mode: rule.mode,
      thresholdPaise: rule.thresholdPaise ?? null,
    })),
  }));
}

const PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "Main Road",
  phone: "9800000000",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "Thank you",
  receiptWidth: "80mm",
  backupFolder: "",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
  idleLockMinutes: 5,
  managerDelegatedKinds: [],
};

function renderRoles() {
  let roles = buildSeededRoles();
  let profile = { ...PROFILE };
  const fake = installFakeShopos({
    "roles.list": () => ({ roles }),
    "roles.setPermission": (input) => {
      roles = roles.map((detail) =>
        detail.role.code !== input.roleCode
          ? detail
          : {
              ...detail,
              permissions: detail.permissions.map((grant) =>
                grant.permission !== input.permission
                  ? grant
                  : {
                      permission: grant.permission,
                      mode: input.mode,
                      thresholdPaise: input.thresholdPaise ?? null,
                    },
              ),
            },
      );
      return { roles };
    },
    "roles.setDiscountLimits": (input) => {
      roles = roles.map((detail) =>
        detail.role.code !== input.roleCode
          ? detail
          : {
              ...detail,
              role: {
                ...detail.role,
                discountLimitBp:
                  input.discountLimitBp === undefined
                    ? detail.role.discountLimitBp
                    : input.discountLimitBp,
                discountLimitPaise:
                  input.discountLimitPaise === undefined
                    ? detail.role.discountLimitPaise
                    : input.discountLimitPaise,
              },
            },
      );
      return { roles };
    },
    "settings.get": () => profile,
    "settings.update": (updated) => {
      profile = { ...updated };
      return profile;
    },
  });
  renderWithTheme(
    <ToastProvider>
      <RolesScreen />
    </ToastProvider>,
  );
  return fake;
}

describe("RolesScreen (T026)", () => {
  it("renders the 20 permissions grid, updates stock threshold, role discount limits and manager delegation", async () => {
    const fake = renderRoles();
    const permissionRows = await screen.findAllByTestId(TEST_IDS.permissionRow);
    expect(permissionRows).toHaveLength(20);

    // Update manager stock adjustment threshold to ₹500 (50000 paise).
    const stockRow = screen.getByTestIdWithText(TEST_IDS.permissionRow, "Stock adjustment");
    const thresholdInput = within(stockRow).getByTestId(TEST_IDS.thresholdInput);
    await userEvent.clear(thresholdInput);
    await userEvent.type(thresholdInput, "500");
    await userEvent.click(within(stockRow).getByTestId(TEST_IDS.saveThresholdButton));

    expect(fake.calls).toContainEqual({
      commandName: "roles.setPermission",
      input: {
        roleCode: "manager",
        permission: "stock.adjust",
        mode: "allow",
        thresholdPaise: 50000,
      },
    });

    // Save counter role discount limit (5% and ₹200).
    const counterLimitRow = screen.getByTestIdWithText(TEST_IDS.limitRow, "Counter");
    const percentInput = within(counterLimitRow).getByTestId(TEST_IDS.discountPercentInput);
    const rupeeInput = within(counterLimitRow).getByTestId(TEST_IDS.discountRupeesInput);
    await userEvent.clear(percentInput);
    await userEvent.type(percentInput, "5");
    await userEvent.type(rupeeInput, "200");
    await userEvent.click(within(counterLimitRow).getByTestId(TEST_IDS.saveLimitsButton));

    expect(fake.calls).toContainEqual({
      commandName: "roles.setDiscountLimits",
      input: {
        roleCode: "counter",
        discountLimitBp: 500,
        discountLimitPaise: 20000,
      },
    });

    // Toggle independent manager delegation for bill cancel via settings.update.
    const cancelCheckbox = screen.getByTestIdWithRole(TEST_IDS.delegationCheckbox, {
      role: "checkbox",
      name: /Cancel bill/,
    });
    await userEvent.click(cancelCheckbox);

    expect(fake.calls).toContainEqual({
      commandName: "settings.update",
      input: expect.objectContaining({
        managerDelegatedKinds: ["cancel"],
      }),
    });
  });
});
