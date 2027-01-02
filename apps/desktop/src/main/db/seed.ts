import { insertCatalogueSeed } from "./catalogueSeed";
import type { DB, Handle } from "./connection";
import { newId, nowMs } from "./ids";
import { insertKhataSeed } from "./khataSeed";
import { insertLookupSeed } from "./lookupSeed";
import { device, location, shopProfile } from "./schema";
import { insertSystemItemSeed } from "./systemItemSeed";

export const SHOP_FLOOR_NAME = "Shop floor";

export interface ICtx {
  businessId: string;
  shopId: string;
  deviceId: string;
}

/**
 * First run: create the single business, single shop and a default shop profile.
 * The profile row also persists the device id. Returns the context used by repositories.
 */
export function ensureSeed(db: DB): ICtx {
  const existing = db.select().from(shopProfile).get();
  if (existing) {
    return {
      businessId: existing.businessId,
      shopId: existing.shopId,
      deviceId: existing.deviceId,
    };
  }
  const ctx: ICtx = { businessId: newId(), shopId: newId(), deviceId: newId() };
  // One transaction: a half-seeded shop (profile without a shop floor) would block every stock write.
  db.transaction((tx) => insertFirstRunRows(tx, ctx));
  return ctx;
}

function insertFirstRunRows(tx: Handle, ctx: ICtx): void {
  const now = nowMs();
  tx.insert(shopProfile)
    .values({
      id: newId(),
      ...ctx,
      createdAt: now,
      updatedAt: now,
      name: "My Shop",
      address: "",
      phone: "",
      seriesCode: "C1",
      numberTemplate: "{series}/{fy}/{seq}",
      footer: "",
      receiptWidth: "80mm",
      backupFolder: "",
    })
    .run();
  insertDevice(tx, ctx, now);
  tx.insert(location)
    .values({
      id: newId(),
      businessId: ctx.businessId,
      shopId: ctx.shopId,
      createdAt: now,
      updatedAt: now,
      name: SHOP_FLOOR_NAME,
      kind: "shop_floor",
    })
    .run();
  insertCatalogueSeed(tx, ctx);
  insertLookupSeed(tx, ctx);
  insertKhataSeed(tx, ctx);
  insertSystemItemSeed(tx, ctx);
}

export function loadCtx(db: DB): ICtx {
  const row = db.select().from(shopProfile).get();
  if (!row) return ensureSeed(db);
  return { businessId: row.businessId, shopId: row.shopId, deviceId: row.deviceId };
}

function insertDevice(tx: Handle, ctx: ICtx, now: number) {
  // The device seed trigger also installs the initial roles and cash kinds on upgrade.
  tx.insert(device)
    .values({
      id: ctx.deviceId,
      businessId: ctx.businessId,
      shopId: ctx.shopId,
      createdAt: now,
      updatedAt: now,
      counterCode: "C1",
      label: "My Shop",
    })
    .run();
}
