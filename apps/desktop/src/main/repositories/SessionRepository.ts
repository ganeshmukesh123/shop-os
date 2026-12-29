import { and, eq } from "drizzle-orm";
import type { DB } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appRole, appUser, shopProfile } from "../db/schema";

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
  record(userId: string, failed: number, until: number | null, now: number) {
    this.db
      .update(appUser)
      .set({ failedPinCount: failed, lockedUntil: until, updatedAt: now })
      .where(and(eq(appUser.id, userId), eq(appUser.shopId, this.ctx.shopId)))
      .run();
  }
}
