import { and, eq } from "drizzle-orm";
import type { DB, Handle } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appRole, appUser, shopProfile, rolePermission } from "../db/schema";

export class SessionRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}
  idleMillis() {
    const profile = this.db
      .select({ minutes: shopProfile.idleLockMinutes })
      .from(shopProfile)
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .get();
    return (profile?.minutes ?? 5) * 60000;
  }
  find(userId: string) {
    return this.db
      .select({
        id: appUser.id,
        name: appUser.name,
        role: appRole.code,
        active: appUser.isActive,
        pinHash: appUser.pinHash,
        failed: appUser.failedPinCount,
        until: appUser.lockedUntil,
      })
      .from(appUser)
      .innerJoin(appRole, eq(appRole.id, appUser.roleId))
      .where(
        and(
          eq(appUser.id, userId),
          eq(appUser.shopId, this.ctx.shopId),
          eq(appRole.shopId, this.ctx.shopId),
        ),
      )
      .get();
  }
  accounts() {
    return this.db
      .select({ id: appUser.id, name: appUser.name })
      .from(appUser)
      .where(and(eq(appUser.shopId, this.ctx.shopId), eq(appUser.isActive, 1)))
      .orderBy(appUser.name)
      .all();
  }
  permissions(id: string) {
    return this.db
      .select({ key: rolePermission.permission, mode: rolePermission.mode })
      .from(appUser)
      .innerJoin(rolePermission, eq(rolePermission.roleId, appUser.roleId))
      .where(and(eq(appUser.id, id), eq(rolePermission.shopId, this.ctx.shopId)))
      .all()
      .filter((row) => row.mode !== "deny")
      .map((row) => row.key);
  }
  record(
    userId: string,
    attempt: { failed: number; until: number | null; now: number },
    audit: (tx: Handle) => void,
  ) {
    this.db.transaction((tx) => {
      tx.update(appUser)
        .set({ failedPinCount: attempt.failed, lockedUntil: attempt.until, updatedAt: attempt.now })
        .where(and(eq(appUser.id, userId), eq(appUser.shopId, this.ctx.shopId)))
        .run();
      audit(tx);
    });
  }
  log(audit: (tx: Handle) => void) {
    this.db.transaction(audit);
  }
}
