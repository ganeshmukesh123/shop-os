import { and, eq, isNull } from "drizzle-orm";
import type { Handle } from "../db/connection";
import { newId } from "../db/ids";
import { appUser, appRole, ownerRecovery } from "../db/schema";
import type { ICtx } from "../db/seed";

// The first-owner contract requires zero users across the entire database.
export function hasAnyUser(db: Handle) {
  return !!db.select({ id: appUser.id }).from(appUser).limit(1).get();
}
export class RecoveryRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}
  configured() {
    return hasAnyUser(this.db);
  }
  current() {
    return this.db
      .select({
        id: ownerRecovery.id,
        userId: ownerRecovery.userId,
        hash: ownerRecovery.codeHash,
        failed: ownerRecovery.failedAttempts,
        until: ownerRecovery.lockedUntil,
      })
      .from(ownerRecovery)
      .innerJoin(appUser, eq(appUser.id, ownerRecovery.userId))
      .innerJoin(appRole, eq(appRole.id, appUser.roleId))
      .where(
        and(
          eq(ownerRecovery.shopId, this.ctx.shopId),
          eq(appUser.shopId, this.ctx.shopId),
          eq(appUser.isActive, 1),
          eq(appRole.code, "owner"),
          isNull(ownerRecovery.usedAt),
        ),
      )
      .get();
  }
  issue(userId: string, codeHash: string, now: number) {
    this.db
      .insert(ownerRecovery)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        userId,
        codeHash,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
  fail(id: string, failedAttempts: number, lockedUntil: number | null, now: number) {
    this.db
      .update(ownerRecovery)
      .set({ failedAttempts, lockedUntil, updatedAt: now })
      .where(eq(ownerRecovery.id, id))
      .run();
  }
  consume(row: { id: string; userId: string }, pinHash: string, now: number) {
    this.db
      .update(ownerRecovery)
      .set({ usedAt: now, updatedAt: now })
      .where(eq(ownerRecovery.id, row.id))
      .run();
    this.db
      .update(appUser)
      .set({ pinHash, failedPinCount: 0, lockedUntil: null, updatedAt: now })
      .where(eq(appUser.id, row.userId))
      .run();
  }
}
