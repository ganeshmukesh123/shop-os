import { eq } from "drizzle-orm";
import {
  MANAGER_DELEGABLE_KINDS,
  type ApprovalKind,
  type ReceiptWidth,
  type SavedTheme,
  type IShopProfile,
  type ThemePreference,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import { nowMs } from "../../db/ids";
import { shopProfile } from "../../db/schema";
import type { ICtx } from "../../db/seed";

function parseDelegatedKinds(raw: string): ApprovalKind[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const allowed = new Set<string>(MANAGER_DELEGABLE_KINDS);
    return Array.from(
      new Set(
        parsed.filter(
          (entry): entry is ApprovalKind => typeof entry === "string" && allowed.has(entry),
        ),
      ),
    );
  } catch {
    return [];
  }
}

export class SettingsRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  get(): IShopProfile {
    const profileRow = this.databaseHandle
      .select()
      .from(shopProfile)
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .get();
    if (!profileRow) throw new Error("shop profile missing: first-run seed has not run");
    return {
      name: profileRow.name,
      address: profileRow.address,
      phone: profileRow.phone,
      seriesCode: profileRow.seriesCode,
      numberTemplate: profileRow.numberTemplate,
      footer: profileRow.footer,
      receiptWidth: profileRow.receiptWidth as ReceiptWidth,
      backupFolder: profileRow.backupFolder,
      docTitle: profileRow.docTitle,
      roundBillTotal: profileRow.roundBillTotal === 1,
      timeZone: profileRow.timeZone,
      idleLockMinutes: profileRow.idleLockMinutes,
      managerDelegatedKinds: parseDelegatedKinds(profileRow.managerDelegatedKinds),
      ...(profileRow.upiVpa !== null ? { upiVpa: profileRow.upiVpa } : {}),
      ...(profileRow.upiPayeeName !== null ? { upiPayeeName: profileRow.upiPayeeName } : {}),
    };
  }

  /** The theme is outside ShopProfile, so saving the profile from Settings never overwrites it. */
  getTheme(): SavedTheme {
    const themeRow = this.databaseHandle
      .select({ theme: shopProfile.theme })
      .from(shopProfile)
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .get();
    return { theme: (themeRow?.theme ?? null) as ThemePreference | null };
  }

  setTheme(theme: ThemePreference): { theme: ThemePreference } {
    this.databaseHandle
      .update(shopProfile)
      .set({ theme, updatedAt: nowMs() })
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .run();
    return { theme };
  }

  update(newProfile: IShopProfile): IShopProfile {
    const { idleLockMinutes, managerDelegatedKinds, upiVpa, upiPayeeName, ...baseProfile } =
      newProfile;
    this.databaseHandle
      .update(shopProfile)
      .set({
        ...baseProfile,
        roundBillTotal: baseProfile.roundBillTotal ? 1 : 0,
        ...(idleLockMinutes !== undefined ? { idleLockMinutes } : {}),
        ...(managerDelegatedKinds !== undefined
          ? { managerDelegatedKinds: JSON.stringify(Array.from(new Set(managerDelegatedKinds))) }
          : {}),
        ...(upiVpa !== undefined ? { upiVpa } : {}),
        ...(upiPayeeName !== undefined ? { upiPayeeName } : {}),
        updatedAt: nowMs(),
      })
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .run();
    return this.get();
  }
}
