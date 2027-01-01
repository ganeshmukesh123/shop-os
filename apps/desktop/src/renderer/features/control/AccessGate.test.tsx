import { Dialog } from "@radix-ui/themes";
import { render, screen, fireEvent } from "@testing-library/react";
import { installFakeShopos } from "../../../../tests/helpers/fakeShopos";
import { AccessGate, CounterControls } from "./AccessGate";
import { ACCESS_IDS as ids } from "./constants";

const user = { id: "user", name: "Owner", role: "owner" } as const;
const fill = (id: string, value: string) =>
  fireEvent.change(screen.getByTestId(id), { target: { value } });
it("keeps the counter hidden until the owner saves the recovery code and signs in", async () => {
  let setup = true;
  let signedIn = false;
  installFakeShopos({
    "session.current": () => ({
      accounts: setup ? [] : [user],
      needsSetup: setup,
      isLocked: false,
      user: signedIn ? user : undefined,
    }),
    "session.setupOwner": () => {
      setup = false;
      return { user, recoveryCode: "ABCD-EFGH-JKLM" };
    },
    "settings.getTheme": () => ({ theme: null }),
    "settings.setTheme": (input) => input,
    "session.signIn": () => {
      signedIn = true;
      return { user, role: user.role, permissions: [] };
    },
    "session.touch": () => ({ lockAtMs: Date.now() + 300000 }),
  });
  render(
    <AccessGate>
      <div data-testid="counter-content" />
    </AccessGate>,
  );
  await screen.findByTestId(ids.name);
  expect(screen.queryByTestId("counter-content")).toBeNull();
  fill(ids.name, "Owner");
  fill(ids.pin, "1234");
  fill(ids.confirm, "1235");
  fireEvent.click(screen.getByTestId(ids.submit));
  await screen.findByTestId(ids.error);
  expect((screen.getByTestId(ids.pin) as HTMLInputElement).value).toBe("");
  fill(ids.pin, "1234");
  fill(ids.confirm, "1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  expect((await screen.findByTestId(ids.code)).textContent).toBe("ABCD-EFGH-JKLM");
  fireEvent.click(screen.getByTestId(ids.saved));
  await screen.findByTestId(ids.account);
  fill(ids.pin, "1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  expect(await screen.findByTestId("counter-content")).toBeTruthy();
});
it("locks without losing work, unlocks and signs out", async () => {
  let locked = false;
  let active = true;
  installFakeShopos({
    "session.current": () => ({
      accounts: [user],
      needsSetup: false,
      isLocked: locked,
      user: active ? user : undefined,
    }),
    "session.touch": () => ({ lockAtMs: Date.now() + 300000 }),
    "session.lock": () => {
      locked = true;
      return {};
    },
    "session.switchUser": () => {
      locked = false;
      return { user, role: user.role, permissions: [] };
    },
    "session.signOut": () => {
      active = false;
      return {};
    },
  });
  render(
    <AccessGate>
      <CounterControls collapsed={false} />
      <input data-testid="work" />
    </AccessGate>,
  );
  const work = await screen.findByTestId("work");
  fill("work", "unfinished bill");
  fireEvent.click(screen.getByTestId(ids.lock));
  await screen.findByTestId(ids.account);
  expect(work.closest("[hidden]")).toBeTruthy();
  fill(ids.pin, "1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  await vi.waitFor(() => expect(work.closest("[hidden]")).toBeNull());
  expect(screen.getByTestId("work")).toBe(work);
  fireEvent.click(screen.getByTestId(ids.exit));
  await screen.findByTestId(ids.account);
  await vi.waitFor(() => expect(screen.queryByTestId("work")).toBeNull());
});
it("recovers after a load error and prints the replacement code on request", async () => {
  let retry = false;
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  installFakeShopos({
    "session.current": () => {
      if (!retry) throw new Error("Not ready");
      return { accounts: [user], needsSetup: false, isLocked: false };
    },
    "session.recoverOwner": () => ({ newRecoveryCode: "AAAA-BBBB-CCCC" }),
  });
  render(<AccessGate>Counter</AccessGate>);
  const button = await screen.findByTestId(ids.retry);
  retry = true;
  fireEvent.click(button);
  fireEvent.click(await screen.findByTestId(ids.forgot));
  fill(ids.recovery, "BBBB-CCCC-DDDD");
  fill(ids.pin, "4321");
  fill(ids.confirm, "4321");
  fireEvent.click(screen.getByTestId(ids.submit));
  fireEvent.click(await screen.findByTestId(ids.print));
  expect(print).toHaveBeenCalledOnce();
  print.mockRestore();
});
it("clears typed digits on account changes and explains attempts left", async () => {
  const { calls } = installFakeShopos({
    "session.current": () => ({
      accounts: [user, { id: "staff", name: "Staff" }],
      needsSetup: false,
      isLocked: false,
    }),
    "session.signIn": () => {
      throw Object.assign(new Error("Incorrect PIN."), {
        code: "WRONG_PIN",
        details: { attemptsLeft: 3 },
      });
    },
  });
  render(<AccessGate>Counter</AccessGate>);
  await screen.findByTestId(ids.account);
  const digits = screen.getAllByTestId(ids.digit);
  fireEvent.click(digits[0]!);
  fireEvent.click(screen.getAllByTestId(ids.tile)[1]!);
  const pin = screen.getByTestId(ids.pin) as HTMLInputElement;
  expect(pin.value).toBe("");
  fireEvent.click(digits[1]!);
  fireEvent.click(screen.getByTestId(ids.erase));
  for (const digit of digits.slice(0, 4)) fireEvent.click(digit);
  expect(pin.value).toBe("1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  expect((await screen.findByTestId(ids.error)).textContent).toContain("3 attempts left");
  expect(calls).toContainEqual({
    commandName: "session.signIn",
    input: { userId: "staff", pin: "1234" },
  });
  expect(pin.value).toBe("");
  fireEvent.click(digits[0]!);
  fireEvent.click(screen.getByTestId(ids.clear));
  expect(pin.value).toBe("");
});
it("warns about the last attempt without dismissing the lock screen on Escape", async () => {
  installFakeShopos({
    "session.current": () => ({ accounts: [user], needsSetup: false, isLocked: true, user }),
    "session.switchUser": () => {
      throw Object.assign(new Error("Incorrect PIN."), {
        code: "WRONG_PIN",
        details: { attemptsLeft: 1 },
      });
    },
  });
  render(<AccessGate>Counter</AccessGate>);
  await screen.findByTestId(ids.account);
  fireEvent.keyDown(window, { ctrlKey: true, key: "2" });
  expect(
    fireEvent(
      screen.getByTestId(ids.account).closest("dialog") as HTMLDialogElement,
      new Event("cancel", { cancelable: true }),
    ),
  ).toBe(false);
  fill(ids.pin, "1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  expect((await screen.findByTestId(ids.error)).textContent).toContain("1 attempt left");
});

it("keeps the underlying dialog open during shield interactions", async () => {
  const change = vi.fn();
  installFakeShopos({
    "session.current": () => ({ user, accounts: [user], needsSetup: false, isLocked: true }),
  });
  render(
    <AccessGate>
      <Dialog.Root open onOpenChange={change}>
        <Dialog.Content aria-describedby={undefined}>
          <Dialog.Title>Unfinished bill</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>
    </AccessGate>,
  );
  const pin = await screen.findByTestId(ids.pin);
  await new Promise((resolve) => setTimeout(resolve, 0));
  fireEvent.pointerDown(pin);
  fireEvent.focusIn(pin);
  fireEvent.click(pin);
  fill(ids.pin, "1234");
  fireEvent.keyDown(pin, { key: "Escape" });
  expect(change).not.toHaveBeenCalled();
});

it("protects the PIN during verification and restores keyboard focus after lockout", async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const signIn = vi.fn(async () => {
    await pending;
    throw Object.assign(new Error("Locked"), {
      code: "USER_LOCKED",
      details: { until: Date.now() + 30000 },
    });
  });
  installFakeShopos({
    "session.current": () => ({ accounts: [user], needsSetup: false, isLocked: false }),
    "session.signIn": signIn,
  });
  render(<AccessGate>Counter</AccessGate>);
  const pin = (await screen.findByTestId(ids.pin)) as HTMLInputElement;
  await vi.waitFor(() => expect(document.activeElement).toBe(pin));
  const tile = screen.getByTestId(ids.tile);
  tile.focus();
  fireEvent.click(tile);
  expect(document.activeElement).toBe(pin);
  const digit = screen.getAllByTestId(ids.digit)[0]!;
  digit.focus();
  fireEvent.click(digit);
  expect(document.activeElement).toBe(pin);
  fill(ids.pin, "1234");
  fireEvent.click(screen.getByTestId(ids.submit));
  expect(pin.readOnly).toBe(true);
  fill(ids.pin, "9");
  expect(pin.value).toBe("");
  release();
  expect((await screen.findByTestId(ids.error)).textContent).toContain("30 seconds");
  expect(document.activeElement).toBe(pin);
  expect(signIn).toHaveBeenCalledOnce();
});
