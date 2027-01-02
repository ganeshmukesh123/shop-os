import userEvent from "@testing-library/user-event";
import type { IUserProfile } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { USERS_TEST_IDS as TEST_IDS } from "./constants";
import { UsersScreen } from "./UsersScreen";

const OWNER: IUserProfile = {
  id: "owner-1",
  name: "Shop Owner",
  role: "owner",
  isActive: true,
  discountLimitBp: null,
  discountLimitPaise: null,
};

const STAFF: IUserProfile = {
  id: "staff-1",
  name: "Raju",
  role: "counter",
  isActive: true,
  discountLimitBp: null,
  discountLimitPaise: 5000,
};

function renderUsers(initialUsers: IUserProfile[] = [OWNER, STAFF]) {
  let directory = [...initialUsers];
  const fake = installFakeShopos({
    "users.list": () => ({ users: directory }),
    "users.save": (input) => {
      if (input.id !== undefined) {
        const updated: IUserProfile = {
          id: input.id,
          name: input.name,
          role: input.role,
          isActive: directory.find((entry) => entry.id === input.id)?.isActive ?? true,
          discountLimitBp: input.discountLimitBp ?? null,
          discountLimitPaise: input.discountLimitPaise ?? null,
        };
        directory = directory.map((entry) => (entry.id === input.id ? updated : entry));
        return { user: updated };
      }
      const created: IUserProfile = {
        id: `user-${directory.length + 1}`,
        name: input.name,
        role: input.role,
        isActive: true,
        discountLimitBp: input.discountLimitBp ?? null,
        discountLimitPaise: input.discountLimitPaise ?? null,
      };
      directory = [...directory, created];
      return { user: created };
    },
    "users.setActive": ({ id, active }) => {
      if (id === OWNER.id && !active) {
        throw Object.assign(new Error("Keep one active owner."), { code: "LAST_OWNER" });
      }
      const target = directory.find((entry) => entry.id === id)!;
      const updated = { ...target, isActive: active };
      directory = directory.map((entry) => (entry.id === id ? updated : entry));
      return { user: updated };
    },
    "users.resetPin": ({ id }) => ({
      user: directory.find((entry) => entry.id === id)!,
    }),
  });
  renderWithTheme(
    <ToastProvider>
      <UsersScreen />
    </ToastProvider>,
  );
  return fake;
}

describe("UsersScreen (T026)", () => {
  it("lists users, creates a new user with discount override and edits an existing user", async () => {
    const fake = renderUsers();
    const rows = await screen.findAllByTestId(TEST_IDS.userRow);
    expect(rows).toHaveLength(2);
    expect(rows[1]!.textContent).toContain("Raju");
    expect(rows[1]!.textContent).toContain("₹50.00");

    await userEvent.click(screen.getByTestId(TEST_IDS.addButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.nameInput), "Mohan");
    await userEvent.type(screen.getByTestId(TEST_IDS.pinInput), "5678");
    await userEvent.type(screen.getByTestId(TEST_IDS.discountPercentInput), "5");
    await userEvent.type(screen.getByTestId(TEST_IDS.discountRupeesInput), "75");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect(fake.calls).toContainEqual({
      commandName: "users.save",
      input: {
        name: "Mohan",
        role: "counter",
        pin: "5678",
        discountLimitBp: 500,
        discountLimitPaise: 7500,
      },
    });
    expect(await screen.findAllByTestId(TEST_IDS.userRow)).toHaveLength(3);

    const rajuRow = screen.getByTestIdWithText(TEST_IDS.userRow, "Raju");
    await userEvent.click(within(rajuRow).getByTestId(TEST_IDS.editButton));
    const rupeeInput = screen.getByTestId(TEST_IDS.discountRupeesInput);
    await userEvent.clear(rupeeInput);
    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect(fake.calls).toContainEqual({
      commandName: "users.save",
      input: {
        id: STAFF.id,
        name: "Raju",
        role: "counter",
        discountLimitBp: null,
        discountLimitPaise: null,
      },
    });
  });

  it("toggles active status, shows LAST_OWNER error and resets a PIN", async () => {
    const fake = renderUsers();
    const ownerRow = await screen.findByTestIdWithText(TEST_IDS.userRow, "Shop Owner");
    await userEvent.click(within(ownerRow).getByTestId(TEST_IDS.toggleActiveButton));
    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain(
      "Keep one active owner.",
    );

    const rajuRow = screen.getByTestIdWithText(TEST_IDS.userRow, "Raju");
    await userEvent.click(within(rajuRow).getByTestId(TEST_IDS.toggleActiveButton));
    expect(fake.calls).toContainEqual({
      commandName: "users.setActive",
      input: { id: STAFF.id, active: false },
    });

    await userEvent.click(within(rajuRow).getByTestId(TEST_IDS.resetPinButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.resetPinInput), "9182");
    await userEvent.click(screen.getByTestId(TEST_IDS.confirmResetPinButton));
    expect(fake.calls).toContainEqual({
      commandName: "users.resetPin",
      input: { id: STAFF.id, pin: "9182" },
    });
  });
});
