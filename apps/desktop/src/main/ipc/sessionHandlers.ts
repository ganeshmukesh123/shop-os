import { z } from "zod";
import type { ISessionCommands } from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
import { cmd } from "./command";

const empty = z.object({}).strict();
const pin = z.string().regex(/^[0-9]{4,6}$/, "Enter 4 to 6 digits.");
const account = z.object({ userId: z.string().min(1).max(80), pin }).strict();
const newPin = z.string().max(64);
const setup = z.object({ name: z.string().trim().min(1).max(60), pin: newPin }).strict();
const recovery = z.object({ recoveryCode: z.string().min(1).max(32), newPin }).strict();

export function sessionHandlers(guard: CommandGuard): Pick<Handlers, keyof ISessionCommands> {
  const { session, users, ownerAccess } = guard;
  const login = async (input: ISessionCommands["session.signIn"][0]) => {
    const user = await session.signIn(input.userId, input.pin);
    return { user, role: user.role, permissions: users.permissions(user.id) };
  };
  return {
    "session.current": cmd<"session.current">(empty, () => {
      const current = session.current();
      return {
        ...current,
        ...(current.user ? { permissions: users.permissions(current.user.id) } : {}),
        accounts: users.accounts(),
        needsSetup: guard.needsSetup(),
      };
    }),
    "session.setupOwner": cmd<"session.setupOwner">(setup, (input) =>
      ownerAccess.setupOwner(input),
    ),
    "session.recoverOwner": cmd<"session.recoverOwner">(
      recovery,
      (input: ISessionCommands["session.recoverOwner"][0]) =>
        ownerAccess.recoverOwner(input.recoveryCode, input.newPin),
    ),
    "session.signIn": cmd<"session.signIn">(account, login),
    "session.switchUser": cmd<"session.switchUser">(account, login),
    "session.touch": cmd<"session.touch">(empty, () => session.touch()),
    "session.lock": cmd<"session.lock">(empty, () => {
      session.lock();
      return {};
    }),
    "session.signOut": cmd<"session.signOut">(empty, () => {
      session.signOut();
      return {};
    }),
  };
}
