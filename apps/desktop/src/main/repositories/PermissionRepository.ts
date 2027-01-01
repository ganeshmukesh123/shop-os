import { eq, and } from "drizzle-orm";
import type { DB } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appUser, rolePermission } from "../db/schema";

export class PermissionRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}
  configured() {
    return !!this.db
      .select({ id: appUser.id })
      .from(appUser)
      .where(eq(appUser.shopId, this.ctx.shopId))
      .get();
  }
  grant(userId: string, key: string) {
    return this.db
      .select({ mode: rolePermission.mode, thresholdPaise: rolePermission.thresholdPaise })
      .from(appUser)
      .innerJoin(rolePermission, eq(rolePermission.roleId, appUser.roleId))
      .where(
        and(
          eq(appUser.id, userId),
          eq(appUser.shopId, this.ctx.shopId),
          eq(appUser.isActive, 1),
          eq(rolePermission.shopId, this.ctx.shopId),
          eq(rolePermission.permission, key),
        ),
      )
      .get();
  }
}
