import { z } from "zod";
import type { IUserCommands, RoleCode } from "@shopos/core";
import type { UserService } from "../services/users/UserService";
import type { Handlers } from "./handlers";
import { cmd } from "./command";
const id = z.string().min(1).max(80);
const pin = z.string().max(64);
const discountLimitBp = z.number().int().min(0).max(10000).nullable().optional();
const discountLimitPaise = z.number().int().min(0).nullable().optional();
const details = z.object({
  name: z.string().trim().min(1).max(60),
  role: z.enum(["owner", "manager", "counter", "godown", "accountant"]),
  discountLimitBp,
  discountLimitPaise,
});
const save = z.union([details.extend({ id }).strict(), details.extend({ pin }).strict()]);
function profile(user: ReturnType<UserService["list"]>[number]) {
  return {
    id: user.id,
    name: user.name,
    role: user.role as RoleCode,
    isActive: user.isActive,
    discountLimitBp: user.discountLimitBp,
    discountLimitPaise: user.discountLimitPaise,
  };
}
export function userHandlers(users: UserService): Pick<Handlers, keyof IUserCommands> {
  return {
    "users.list": cmd<"users.list">(z.object({}).strict(), () => ({
      users: users.list().map(profile),
    })),
    "users.save": cmd<"users.save">(save, async (input: IUserCommands["users.save"][0]) => ({
      user: profile(
        input.id !== undefined
          ? users.edit(input.id, input.name, input.role, {
              discountLimitBp: input.discountLimitBp,
              discountLimitPaise: input.discountLimitPaise,
            })
          : await users.create(input),
      ),
    })),
    "users.setActive": cmd<"users.setActive">(
      z.object({ id, active: z.boolean() }).strict(),
      (input: IUserCommands["users.setActive"][0]) => ({
        user: profile(users.setActive(input.id, input.active)),
      }),
    ),
    "users.resetPin": cmd<"users.resetPin">(
      z.object({ id, pin }).strict(),
      async (input: IUserCommands["users.resetPin"][0]) => ({
        user: profile(await users.resetPin(input.id, input.pin)),
      }),
    ),
  };
}
