import { CoreError, type RoleCode } from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import type { SessionManager } from "../../session/SessionManager";
import { hashPin } from "../../session/pinHasher";
import { UserRepository } from "../../repositories/UserRepository";
import { RoleRepository } from "../../repositories/RoleRepository";
import type { IAuditPort } from "../audit/AuditService";
import {
  applyPermissionEdit,
  applyRoleDiscountEdit,
  isDemotingLastOwner,
  isSameProfile,
  resolveUserLimits,
  validateDiscountLimits,
  type IEditUserLimits,
  type IGrantEdit,
  type IRoleDiscountEdit,
} from "./roleAdmin";

export interface ICreateUserInput {
  name: string;
  role: RoleCode;
  pin: string;
  discountLimitBp?: number | null;
  discountLimitPaise?: number | null;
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
  async create(input: ICreateUserInput) {
    const actor = this.owner(this.db);
    const name = this.validName(input.name);
    const limits = validateDiscountLimits({
      bp: input.discountLimitBp ?? null,
      paise: input.discountLimitPaise ?? null,
    });
    const pinHash = await this.encodePin(input.pin);

    return this.db.transaction((tx) => {
      if (this.owner(tx) !== actor)
        throw new CoreError("PERMISSION_DENIED", "The signed-in owner changed.");
      const role = new RoleRepository(tx, this.ctx).get(input.role);
      if (!role) throw new CoreError("INVALID_FIELD", "Unknown role.");
      const user = new UserRepository(tx, this.ctx).insert(name, role.id, pinHash, limits);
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
  listRoles() {
    this.owner(this.db);
    return new RoleRepository(this.db, this.ctx).listRoles();
  }
  edit(id: string, rawName: string, roleCode: RoleCode, limitOverrides?: IEditUserLimits) {
    return this.db.transaction((tx) => {
      const userId = this.owner(tx);
      const users = new UserRepository(tx, this.ctx);
      const before = users.get(id);
      const role = new RoleRepository(tx, this.ctx).get(roleCode);
      const name = this.validName(rawName);
      if (!before || !role)
        throw new CoreError("INVALID_FIELD", "Check the account, name and role.");
      const limits = resolveUserLimits(before, limitOverrides);
      if (isSameProfile(before, name, roleCode, limits)) return before;
      if (isDemotingLastOwner(before, roleCode, users.activeOwners().length)) {
        throw new CoreError("LAST_OWNER", "Keep one active owner.");
      }
      users.edit(id, name, role.id, limits);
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
      const actorId = this.owner(tx);
      applyPermissionEdit(tx, this.ctx, this.audit, { actorId, edit });
    });
  }
  setDiscountLimits(edit: IRoleDiscountEdit) {
    return this.db.transaction((tx) => {
      const actorId = this.owner(tx);
      applyRoleDiscountEdit(tx, this.ctx, this.audit, { actorId, edit });
    });
  }
}
