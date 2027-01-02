import { z } from "zod";
import type { IRoleCommands } from "@shopos/core";
import type { UserService } from "../services/users/UserService";
import type { Handlers } from "./handlers";
import { cmd, none } from "./command";

const roleCode = z.enum(["owner", "manager", "counter", "godown", "accountant"]);
const permissionMode = z.enum(["allow", "request", "deny"]);
const discountLimitBp = z.number().int().min(0).max(10000).nullable().optional();
const discountLimitPaise = z.number().int().min(0).nullable().optional();

const setPermissionInput = z
  .object({
    roleCode,
    permission: z.string().min(1).max(64),
    mode: permissionMode,
    thresholdPaise: z.number().int().min(0).nullable().optional(),
  })
  .strict();

const setDiscountLimitsInput = z
  .object({
    roleCode,
    discountLimitBp,
    discountLimitPaise,
  })
  .strict();

export function roleHandlers(users: UserService): Pick<Handlers, keyof IRoleCommands> {
  return {
    "roles.list": cmd<"roles.list">(none(), () => ({ roles: users.listRoles() })),
    "roles.setPermission": cmd<"roles.setPermission">(
      setPermissionInput,
      (input: IRoleCommands["roles.setPermission"][0]) => {
        users.setPermission(input);
        return { roles: users.listRoles() };
      },
    ),
    "roles.setDiscountLimits": cmd<"roles.setDiscountLimits">(
      setDiscountLimitsInput,
      (input: IRoleCommands["roles.setDiscountLimits"][0]) => {
        users.setDiscountLimits(input);
        return { roles: users.listRoles() };
      },
    ),
  };
}
