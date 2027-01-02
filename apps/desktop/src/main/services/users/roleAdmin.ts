import {
  CoreError,
  discountLimit,
  type IDiscountLimit,
  type PermissionMode,
  type RoleCode,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { RoleRepository } from "../../repositories/RoleRepository";
import type { IAuditPort } from "../audit/AuditService";

export interface IGrantEdit {
  roleCode: RoleCode;
  permission: string;
  mode: PermissionMode;
  thresholdPaise?: number | null;
}

export interface IRoleDiscountEdit {
  roleCode: RoleCode;
  discountLimitBp?: number | null;
  discountLimitPaise?: number | null;
}

function validateAdministration(edit: IGrantEdit) {
  const isOwner = edit.roleCode === "owner";
  const isAdminGrant = ["settings.edit", "users.manage"].includes(edit.permission);
  if (isOwner && isAdminGrant && edit.mode !== "allow") {
    throw new CoreError("PERMISSION_DENIED", "Keep owner administration available.");
  }
  if (!isOwner && edit.permission === "users.manage" && edit.mode !== "deny") {
    throw new CoreError("PERMISSION_DENIED", "Only owners manage accounts.");
  }
}

function resolveGrantThreshold(edit: IGrantEdit, previous: number | null) {
  validateAdministration(edit);
  if (edit.permission !== "stock.adjust" || edit.mode !== "allow") {
    if (edit.thresholdPaise != null) {
      throw new CoreError("INVALID_FIELD", "Only allowed stock adjustments support thresholds.");
    }
    return null;
  }
  return edit.thresholdPaise === undefined ? previous : edit.thresholdPaise;
}

export interface IEditUserLimits {
  discountLimitBp?: number | null;
  discountLimitPaise?: number | null;
}

export function validateDiscountLimits(limits: IDiscountLimit): IDiscountLimit {
  return discountLimit({ bp: null, paise: null }, limits);
}

export function resolveUserLimits(
  before: { discountLimitBp: number | null; discountLimitPaise: number | null },
  limits?: IEditUserLimits,
): IDiscountLimit {
  const bp =
    limits?.discountLimitBp === undefined ? before.discountLimitBp : limits.discountLimitBp;
  const paise =
    limits?.discountLimitPaise === undefined
      ? before.discountLimitPaise
      : limits.discountLimitPaise;
  return validateDiscountLimits({ bp, paise });
}

export function isSameProfile(
  before: {
    name: string;
    role: string;
    discountLimitBp: number | null;
    discountLimitPaise: number | null;
  },
  name: string,
  roleCode: RoleCode,
  limits: IDiscountLimit,
) {
  return (
    before.name === name &&
    before.role === roleCode &&
    before.discountLimitBp === limits.bp &&
    before.discountLimitPaise === limits.paise
  );
}

export function isDemotingLastOwner(
  before: { isActive: boolean; role: string },
  roleCode: RoleCode,
  activeOwnerCount: number,
) {
  return (
    before.isActive && before.role === "owner" && roleCode !== "owner" && activeOwnerCount === 1
  );
}

export function applyPermissionEdit(
  tx: Handle,
  ctx: ICtx,
  audit: IAuditPort,
  options: { actorId: string; edit: IGrantEdit },
) {
  const { actorId, edit } = options;
  const roles = new RoleRepository(tx, ctx);
  const grant = roles.permission(edit.roleCode, edit.permission);
  if (!grant) {
    throw new CoreError("UNKNOWN_PERMISSION", "Unknown permission.");
  }
  const { id, ...before } = grant;
  const thresholdPaise = resolveGrantThreshold(edit, before.thresholdPaise);
  const hasBadThreshold =
    thresholdPaise !== null && (!Number.isSafeInteger(thresholdPaise) || thresholdPaise < 0);
  if (hasBadThreshold) {
    throw new CoreError("INVALID_FIELD", "Enter a valid threshold.");
  }
  const after = { mode: edit.mode, thresholdPaise };
  const isUnchanged = before.mode === after.mode && before.thresholdPaise === thresholdPaise;
  if (isUnchanged) return;
  roles.update(id, edit.mode, thresholdPaise);
  audit.record(tx, {
    action: "permission.update",
    userId: actorId,
    entityType: "role_permission",
    entityId: id,
    beforeJson: JSON.stringify(before),
    afterJson: JSON.stringify(after),
  });
}

export function applyRoleDiscountEdit(
  tx: Handle,
  ctx: ICtx,
  audit: IAuditPort,
  options: { actorId: string; edit: IRoleDiscountEdit },
) {
  const { actorId, edit } = options;
  const roles = new RoleRepository(tx, ctx);
  const roleRow = roles.get(edit.roleCode);
  if (!roleRow) {
    throw new CoreError("INVALID_FIELD", "Unknown role.");
  }
  const before = {
    discountLimitBp: roleRow.discountLimitBp,
    discountLimitPaise: roleRow.discountLimitPaise,
  };
  const nextBp = edit.discountLimitBp === undefined ? before.discountLimitBp : edit.discountLimitBp;
  const nextPaise =
    edit.discountLimitPaise === undefined ? before.discountLimitPaise : edit.discountLimitPaise;
  validateDiscountLimits({ bp: nextBp, paise: nextPaise });
  const isUnchanged = before.discountLimitBp === nextBp && before.discountLimitPaise === nextPaise;
  if (isUnchanged) return;
  const after = { discountLimitBp: nextBp, discountLimitPaise: nextPaise };
  roles.updateDiscountLimits(roleRow.id, nextBp, nextPaise);
  audit.record(tx, {
    action: "role.update_discount_limits",
    userId: actorId,
    entityType: "app_role",
    entityId: roleRow.id,
    beforeJson: JSON.stringify(before),
    afterJson: JSON.stringify(after),
  });
}
