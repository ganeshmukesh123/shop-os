import { and, eq } from "drizzle-orm";
import type { PermissionMode, RoleCode } from "@shopos/core";
import type { Handle } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appRole, rolePermission } from "../db/schema";
import { nowMs } from "../db/ids";

export class RoleRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}
  get(code: RoleCode) {
    return this.db
      .select()
      .from(appRole)
      .where(and(eq(appRole.code, code), eq(appRole.shopId, this.ctx.shopId)))
      .get();
  }
  permission(code: RoleCode, key: string) {
    return this.db
      .select({
        id: rolePermission.id,
        mode: rolePermission.mode,
        thresholdPaise: rolePermission.thresholdPaise,
      })
      .from(rolePermission)
      .innerJoin(appRole, eq(appRole.id, rolePermission.roleId))
      .where(
        and(
          eq(appRole.code, code),
          eq(appRole.shopId, this.ctx.shopId),
          eq(rolePermission.shopId, this.ctx.shopId),
          eq(rolePermission.permission, key),
        ),
      )
      .get();
  }
  update(id: string, mode: PermissionMode, thresholdPaise: number | null) {
    this.db
      .update(rolePermission)
      .set({ mode, thresholdPaise, updatedAt: nowMs() })
      .where(and(eq(rolePermission.id, id), eq(rolePermission.shopId, this.ctx.shopId)))
      .run();
  }
}
