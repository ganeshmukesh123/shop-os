import { randomInt } from "node:crypto";
import { CoreError, lockoutMs, validPin } from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { RecoveryRepository } from "../../repositories/RecoveryRepository";
import { RoleRepository } from "../../repositories/RoleRepository";
import { UserRepository } from "../../repositories/UserRepository";
import { hashPin, hashSecret, verifySecret } from "../../session/pinHasher";
import type { SessionManager } from "../../session/SessionManager";
import type { IAuditPort } from "../audit/AuditService";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateCode() {
  const group = () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return [group(), group(), group()].join("-");
}
function printedCode(raw: string) {
  const compact = raw.replace(/[\s-]/g, "").toUpperCase();
  return compact.length === 12
    ? [compact.slice(0, 4), compact.slice(4, 8), compact.slice(8)].join("-")
    : compact;
}
function locked(until: number) {
  return new CoreError("USER_LOCKED", "Recovery is temporarily locked.", { until });
}
export class OwnerAccess {
  private busy = false;
  private readonly now: () => number;
  private readonly audit: IAuditPort;
  private readonly encodePin: typeof hashPin;
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly session: SessionManager,
    options: { audit: IAuditPort; now?: () => number; encodePin?: typeof hashPin },
  ) {
    this.audit = options.audit;
    this.now = options.now ?? Date.now;
    this.encodePin = options.encodePin ?? hashPin;
  }
  private ensureEmpty(tx: Handle) {
    if (new RecoveryRepository(tx, this.ctx).configured())
      throw new CoreError("ALREADY_SET_UP", "Owner setup has already finished.");
  }
  async setupOwner(input: { name: string; pin: string }) {
    this.ensureEmpty(this.db);
    const name = input.name.trim();
    if (!name || name.length > 60) throw new CoreError("INVALID_FIELD", "Enter the owner's name.");
    const recoveryCode = generateCode();
    const pinHash = await this.encodePin(input.pin);
    const codeHash = await hashSecret(recoveryCode);
    return this.db.transaction(
      (tx) => {
        this.ensureEmpty(tx);
        const role = new RoleRepository(tx, this.ctx).get("owner")!;
        const user = new UserRepository(tx, this.ctx).insert(name, role.id, pinHash);
        new RecoveryRepository(tx, this.ctx).issue(user.id, codeHash, this.now());
        this.audit.record(tx, {
          action: "owner.setup",
          userId: user.id,
          entityType: "app_user",
          entityId: user.id,
        });
        return { user, recoveryCode };
      },
      { behavior: "immediate" },
    );
  }
  private active(tx: Handle) {
    const row = new RecoveryRepository(tx, this.ctx).current();
    if (!row) throw new CoreError("WRONG_RECOVERY_CODE", "Recovery code not accepted.");
    if (row.until !== null && row.until > this.now()) throw locked(row.until);
    return row;
  }
  async recoverOwner(code: string, newPin: string) {
    if (!validPin(newPin)) throw new CoreError("INVALID_PIN", "Enter 4 to 6 digits.");
    if (this.busy) throw new CoreError("AUTH_BUSY", "Recovery in progress.");
    this.busy = true;
    try {
      const original = this.active(this.db);
      const matches = await verifySecret(printedCode(code), original.hash);
      if (!matches) throw this.failure(original.id);
      const newRecoveryCode = generateCode();
      const pinHash = await this.encodePin(newPin);
      const codeHash = await hashSecret(newRecoveryCode);
      this.db.transaction(
        (tx) => {
          const current = this.active(tx);
          if (current.id !== original.id)
            throw new CoreError("WRONG_RECOVERY_CODE", "Code already used.");
          const repository = new RecoveryRepository(tx, this.ctx);
          const now = this.now();
          repository.consume(current, pinHash, now);
          repository.issue(current.userId, codeHash, now);
          this.session.recordSignOut(tx);
          this.audit.record(tx, {
            action: "owner.recover",
            userId: current.userId,
            entityType: "app_user",
            entityId: current.userId,
          });
        },
        { behavior: "immediate" },
      );
      this.session.clearAfterSignOut();
      return { newRecoveryCode };
    } finally {
      this.busy = false;
    }
  }
  private failure(id: string) {
    return this.db.transaction(
      (tx) => {
        const row = this.active(tx);
        const error = new CoreError("WRONG_RECOVERY_CODE", "Recovery code not accepted.");
        if (row.id !== id) return error;
        const failed = row.failed + 1;
        const now = this.now();
        const duration = lockoutMs(failed);
        const until = duration ? now + duration : null;
        new RecoveryRepository(tx, this.ctx).fail(id, failed, until, now);
        this.audit.record(tx, {
          action: until ? "recovery.locked" : "recovery.failed",
          userId: row.userId,
        });
        return until ? locked(until) : error;
      },
      { behavior: "immediate" },
    );
  }
}
