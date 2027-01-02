import { and, eq, sql } from "drizzle-orm";
import type { IDiscountLimit } from "@shopos/core";
import type { Handle } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appUser, appRole } from "../db/schema";
import { newId, nowMs } from "../db/ids";

export class UserRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}
  private profiles() {
    return this.db
      .select({
        id: appUser.id,
        name: appUser.name,
        role: appRole.code,
        isActive: sql`${appUser.isActive}`.mapWith(Boolean),
        discountLimitBp: appUser.discountLimitBp,
        discountLimitPaise: appUser.discountLimitPaise,
      })
      .from(appUser)
      .innerJoin(appRole, and(eq(appUser.roleId, appRole.id), eq(appRole.shopId, this.ctx.shopId)));
  }
  list() {
    return this.profiles()
      .where(eq(appUser.shopId, this.ctx.shopId))
      .orderBy(appUser.name, appUser.id)
      .all();
  }
  edit(id: string, name: string, roleId: string, limits?: IDiscountLimit) {
    this.db
      .update(appUser)
      .set({
        name,
        roleId,
        ...(limits ? { discountLimitBp: limits.bp, discountLimitPaise: limits.paise } : {}),
        updatedAt: nowMs(),
      })
      .where(and(eq(appUser.id, id), eq(appUser.shopId, this.ctx.shopId)))
      .run();
  }
  resetPin(id: string, pinHash: string) {
    this.db
      .update(appUser)
      .set({ pinHash, failedPinCount: 0, lockedUntil: null, updatedAt: nowMs() })
      .where(and(eq(appUser.id, id), eq(appUser.shopId, this.ctx.shopId)))
      .run();
  }
  get(id: string) {
    return this.profiles()
      .where(and(eq(appUser.shopId, this.ctx.shopId), eq(appUser.id, id)))
      .get();
  }
  activeOwners() {
    return this.profiles()
      .where(
        and(
          eq(appUser.shopId, this.ctx.shopId),
          eq(appUser.isActive, 1),
          eq(appRole.code, "owner"),
        ),
      )
      .all();
  }
  insert(name: string, roleId: string, pinHash: string, limits?: IDiscountLimit) {
    const now = nowMs();
    const id = newId();
    this.db
      .insert(appUser)
      .values({
        id,
        name,
        roleId,
        pinHash,
        discountLimitBp: limits?.bp ?? null,
        discountLimitPaise: limits?.paise ?? null,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    return this.get(id)!;
  }
  setActive(id: string, active: boolean) {
    this.db
      .update(appUser)
      .set({ isActive: Number(active), updatedAt: nowMs() })
      .where(and(eq(appUser.id, id), eq(appUser.shopId, this.ctx.shopId)))
      .run();
  }
}
