import { CoreError, type RoleCode, type PermissionMode } from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import type { SessionManager } from "../../session/SessionManager";
import { hashPin } from "../../session/pinHasher";
import { UserRepository } from "../../repositories/UserRepository";
import { RoleRepository } from "../../repositories/RoleRepository";
import type { IAuditPort } from "../audit/AuditService";

interface IGrantEdit {
  roleCode: RoleCode;
  permission: string;
  mode: PermissionMode;
  thresholdPaise?: number | null;
}

function validateAdministration(edit: IGrantEdit) {
  const owner = edit.roleCode === "owner";
  if (owner && ["settings.edit", "users.manage"].includes(edit.permission) && edit.mode !== "allow")
    throw new CoreError("PERMISSION_DENIED", "Keep owner administration available.");
  if (!owner && edit.permission === "users.manage" && edit.mode !== "deny")
    throw new CoreError("PERMISSION_DENIED", "Only owners manage accounts.");
}
function grantThreshold(edit: IGrantEdit, previous: number | null) {
  validateAdministration(edit);
  if (edit.permission !== "stock.adjust" || edit.mode !== "allow") {
    if (edit.thresholdPaise != null)
      throw new CoreError("INVALID_FIELD", "Only allowed stock adjustments support thresholds.");
    return null;
  }
  return edit.thresholdPaise === undefined ? previous : edit.thresholdPaise;
}
export class UserService {
  private readonly audit: IAuditPort;
  private readonly encodePin: typeof hashPin;
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly session: SessionManager,
    options: { audit: IAuditPort; encodePin?: typeof hashPin },
  ) {
    this.audit = options.audit;
    this.encodePin = options.encodePin ?? hashPin;
  }
  private owner(tx: Handle) {
    const state = this.session.current();
    if (!state.user) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    if (state.isLocked) throw new CoreError("SESSION_LOCKED", "Unlock the counter.");
    const actor = new UserRepository(tx, this.ctx).get(state.user.id);
    if (!actor?.isActive || actor.role !== "owner")
      throw new CoreError("PERMISSION_DENIED", "An active owner is required.");
    return actor.id;
  }
  private validName(raw: string) {
    const name = raw.trim();
    if (!name || name.length > 60)
      throw new CoreError("INVALID_FIELD", "Enter a name up to 60 characters.");
    return name;
  }
  async create(input: { name: string; role: RoleCode; pin: string }) {
    const actor = this.owner(this.db);
    const name = this.validName(input.name);
    const pinHash = await this.encodePin(input.pin);

    return this.db.transaction((tx) => {
      if (this.owner(tx) !== actor)
        throw new CoreError("PERMISSION_DENIED", "The signed-in owner changed.");
      const role = new RoleRepository(tx, this.ctx).get(input.role);
      if (!role) throw new CoreError("INVALID_FIELD", "Unknown role.");
      const user = new UserRepository(tx, this.ctx).insert(name, role.id, pinHash);
      this.audit.record(tx, {
        action: "user.create",
        userId: actor,
        entityType: "app_user",
        entityId: user.id,
        afterJson: JSON.stringify(user),
      });
      return user;
    });
  }
  list() {
    this.owner(this.db);
    return new UserRepository(this.db, this.ctx).list();
  }
  edit(id: string, rawName: string, roleCode: RoleCode) {
    return this.db.transaction((tx) => {
      const userId = this.owner(tx);
      const users = new UserRepository(tx, this.ctx);
      const before = users.get(id);
      const role = new RoleRepository(tx, this.ctx).get(roleCode);
      const name = this.validName(rawName);
      if (!before || !role)
        throw new CoreError("INVALID_FIELD", "Check the account, name and role.");
      if (before.name === name && before.role === roleCode) return before;
      if (
        before.isActive &&
        before.role === "owner" &&
        roleCode !== "owner" &&
        users.activeOwners().length === 1
      )
        throw new CoreError("LAST_OWNER", "Keep one active owner.");
      users.edit(id, name, role.id);
      const after = users.get(id)!;
      this.audit.record(tx, {
        action: "user.update",
        userId,
        entityType: "app_user",
        entityId: id,
        beforeJson: JSON.stringify(before),
        afterJson: JSON.stringify(after),
      });
      return after;
    });
  }
  async resetPin(id: string, pin: string) {
    const actor = this.owner(this.db);
    const pinHash = await this.encodePin(pin);
    return this.db.transaction((tx) => {
      if (this.owner(tx) !== actor)
        throw new CoreError("PERMISSION_DENIED", "The signed-in owner changed.");
      const users = new UserRepository(tx, this.ctx);
      const target = users.get(id);
      if (!target) throw new CoreError("INVALID_FIELD", "Unknown user.");
      users.resetPin(id, pinHash);
      this.audit.record(tx, {
        action: "user.reset_pin",
        userId: actor,
        entityType: "app_user",
        entityId: id,
      });
      return target;
    });
  }
  setActive(id: string, active: boolean) {
    return this.db.transaction((tx) => {
      const userId = this.owner(tx);
      const users = new UserRepository(tx, this.ctx);
      const target = users.get(id);
      if (!target) throw new CoreError("INVALID_FIELD", "Unknown user.");
      if (target.isActive === active) return target;
      if (!active && target.role === "owner" && users.activeOwners().length === 1)
        throw new CoreError("LAST_OWNER", "Keep one active owner.");
      users.setActive(id, active);
      this.audit.record(tx, {
        action: "user.set_active",
        userId,
        entityType: "app_user",
        entityId: id,
        beforeJson: JSON.stringify({ isActive: !active }),
        afterJson: JSON.stringify({ isActive: active }),
      });
      return users.get(id)!;
    });
  }
  setPermission(edit: IGrantEdit) {
    return this.db.transaction((tx) => {
      const userId = this.owner(tx);
      const roles = new RoleRepository(tx, this.ctx);
      const grant = roles.permission(edit.roleCode, edit.permission);
      if (!grant) throw new CoreError("UNKNOWN_PERMISSION", "Unknown permission.");
      const { id, ...before } = grant;
      const thresholdPaise = grantThreshold(edit, before.thresholdPaise);
      if (thresholdPaise !== null && (!Number.isSafeInteger(thresholdPaise) || thresholdPaise < 0))
        throw new CoreError("INVALID_FIELD", "Enter a valid threshold.");
      const after = { mode: edit.mode, thresholdPaise };
      if (before.mode === after.mode && before.thresholdPaise === thresholdPaise) return;
      roles.update(id, edit.mode, thresholdPaise);
      this.audit.record(tx, {
        action: "permission.update",
        userId,
        entityType: "role_permission",
        entityId: id,
        beforeJson: JSON.stringify(before),
        afterJson: JSON.stringify(after),
      });
    });
  }
}
