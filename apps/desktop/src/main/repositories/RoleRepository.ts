import { and, asc, eq } from "drizzle-orm";
import type { IRoleDetail, PermissionMode, RoleCode } from "@shopos/core";
import type { Handle } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appRole, rolePermission } from "../db/schema";
import { nowMs } from "../db/ids";

const ROLE_ORDER: readonly RoleCode[] = ["owner", "manager", "counter", "godown", "accountant"];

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
  listRoles(): IRoleDetail[] {
    const roles = this.db.select().from(appRole).where(eq(appRole.shopId, this.ctx.shopId)).all();
    const grants = this.db
      .select({
        roleId: rolePermission.roleId,
        permission: rolePermission.permission,
        mode: rolePermission.mode,
        thresholdPaise: rolePermission.thresholdPaise,
      })
      .from(rolePermission)
      .where(eq(rolePermission.shopId, this.ctx.shopId))
      .orderBy(asc(rolePermission.permission))
      .all();
    return ROLE_ORDER.map((code) => roles.find((roleRow) => roleRow.code === code))
      .filter((roleRow): roleRow is NonNullable<typeof roleRow> => roleRow !== undefined)
      .map((roleRow) => ({
        role: {
          id: roleRow.id,
          code: roleRow.code as RoleCode,
          label: roleRow.label,
          discountLimitBp: roleRow.discountLimitBp,
          discountLimitPaise: roleRow.discountLimitPaise,
        },
        permissions: grants
          .filter((grantRow) => grantRow.roleId === roleRow.id)
          .map((grantRow) => ({
            permission: grantRow.permission,
            mode: grantRow.mode as PermissionMode,
            thresholdPaise: grantRow.thresholdPaise,
          })),
      }));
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
  updateDiscountLimits(
    roleId: string,
    discountLimitBp: number | null,
    discountLimitPaise: number | null,
  ) {
    this.db
      .update(appRole)
      .set({ discountLimitBp, discountLimitPaise, updatedAt: nowMs() })
      .where(and(eq(appRole.id, roleId), eq(appRole.shopId, this.ctx.shopId)))
      .run();
  }
}
