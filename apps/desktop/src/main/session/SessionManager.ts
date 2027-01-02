import type { Handle } from "../db/connection";
import type { IAuditPort } from "../services/audit/AuditService";
import { CoreError, lockoutMs, type RoleCode } from "@shopos/core";
import type { SessionRepository } from "../repositories/SessionRepository";
import { verifyPin } from "./pinHasher";

interface ISessionUser {
  id: string;
  name: string;
  role: RoleCode;
}

export class SessionManager {
  private user?: ISessionUser;
  private lastActivity = 0;
  private locked = false;
  private revision = 0;
  private busy = false;
  constructor(
    private readonly store: SessionRepository,
    private readonly now: () => number = Date.now,
    private readonly verify = verifyPin,
    private readonly audit?: IAuditPort,
  ) {}

  private refreshUser() {
    if (!this.user) return;
    const account = this.store.find(this.user.id);
    if (!account?.active) {
      this.revision++;
      this.user = undefined;
      this.locked = false;
      this.lastActivity = 0;
      return;
    }
    this.user = { id: account.id, name: account.name, role: account.role as RoleCode };
  }
  current() {
    this.refreshUser();
    if (!this.user) return { isLocked: false };
    this.checkIdle(this.now(), this.store.idleMillis());
    return { user: { ...this.user }, isLocked: this.locked };
  }
  private checkIdle(now: number, idle: number) {
    if (now < this.lastActivity || now - this.lastActivity >= idle) this.locked = true;
  }
  touch() {
    this.refreshUser();
    if (!this.user) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    const now = this.now();
    const idle = this.store.idleMillis();
    this.checkIdle(now, idle);
    if (this.locked) throw new CoreError("SESSION_LOCKED", "Unlock the counter.");
    this.lastActivity = now;
    return { lockAtMs: now + idle };
  }
  lock() {
    this.revision++;
    const userId = this.user?.id;
    const wasLocked = this.locked;
    this.locked = !!this.user;
    if (userId && !wasLocked)
      this.store.log((tx) => this.audit?.record(tx, { action: "session.lock", userId }));
  }
  signOut() {
    try {
      if (this.user) this.store.log((tx) => this.recordSignOut(tx));
    } finally {
      this.clearAfterSignOut();
    }
  }
  recordSignOut(tx: Handle) {
    if (this.user) this.audit?.record(tx, { action: "user.sign_out", userId: this.user.id });
  }
  clearAfterSignOut() {
    this.revision++;
    this.user = undefined;
    this.locked = false;
    this.lastActivity = 0;
  }
  switchUser(userId: string, pin: string) {
    return this.signIn(userId, pin);
  }

  private account(userId: string) {
    const user = this.store.find(userId);
    if (!user?.active) throw new CoreError("USER_INACTIVE", "This user is unavailable.");
    if (user.until !== null && user.until > this.now())
      throw new CoreError("USER_LOCKED", "Try again later.", { until: user.until });
    return user;
  }

  async signIn(userId: string, pin: string) {
    if (this.busy) throw new CoreError("AUTH_BUSY", "A PIN check is in progress.");
    this.busy = true;
    try {
      const revision = this.revision;
      const original = this.account(userId);
      const matches = await this.verify(pin, original.pinHash);
      // PIN reset, deactivation or sign-out can happen during async scrypt.
      const user = this.account(userId);
      if (user.pinHash !== original.pinHash)
        throw new CoreError("WRONG_PIN", "PIN changed. Try again.");
      const now = this.now();
      if (!matches) this.fail(userId, user.failed + 1, now);
      if (revision !== this.revision) throw new CoreError("NOT_SIGNED_IN", "Sign in again.");
      const previous = this.user?.id;
      const event =
        previous && previous !== userId
          ? {
              action: "user.switch",
              beforeJson: JSON.stringify({ userId: previous }),
              afterJson: JSON.stringify({ userId }),
            }
          : { action: "user.sign_in" };
      this.store.record(userId, { failed: 0, until: null, now }, (tx) =>
        this.audit?.record(tx, { ...event, userId }),
      );
      this.user = { id: user.id, name: user.name, role: user.role as RoleCode };
      this.locked = false;
      this.lastActivity = now;
      return { ...this.user };
    } finally {
      this.busy = false;
    }
  }

  private fail(userId: string, failed: number, now: number): never {
    const duration = lockoutMs(failed);
    const until = duration ? now + duration : null;
    this.store.record(userId, { failed, until, now }, (tx) => {
      this.audit?.record(tx, { action: "pin.failed", userId });
      if (until) this.audit?.record(tx, { action: "pin.locked", userId });
    });
    if (until !== null) throw new CoreError("USER_LOCKED", "Try again later.", { until });
    throw new CoreError("WRONG_PIN", "Incorrect PIN.", { attemptsLeft: 5 - failed });
  }
}
