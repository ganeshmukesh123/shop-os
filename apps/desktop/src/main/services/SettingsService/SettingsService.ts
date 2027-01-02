import {
  CoreError,
  findClockWarnings,
  settingsSetThemeInput,
  settingsUpdateInput,
  validateNumberTemplate,
  type ClockWarning,
  type SavedTheme,
  type SettingsSetThemeInput,
  type IShopProfile,
  type ThemePreference,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { diffChangedFields } from "../audit/auditDiff";
import type { IAuditPort } from "../audit/AuditService";
import { BillClockRepository } from "../../repositories/BillClockRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";

export class SettingsService {
  private readonly repo: SettingsRepository;
  private readonly billClock: BillClockRepository;
  private onTimeZoneChanged?: (timeZone: string) => void;
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options?: { onTimeZoneChanged?: (timeZone: string) => void },
  ) {
    this.repo = new SettingsRepository(db, ctx);
    this.billClock = new BillClockRepository(db, ctx);
    this.onTimeZoneChanged = options?.onTimeZoneChanged;
  }

  setOnTimeZoneChanged(listener: (timeZone: string) => void): void {
    this.onTimeZoneChanged = listener;
  }

  get(): IShopProfile {
    return this.repo.get();
  }

  update(raw: IShopProfile, actor?: { userId: string; audit: IAuditPort }): IShopProfile {
    const input = settingsUpdateInput.parse(raw);
    const templateValidation = validateNumberTemplate(
      input.numberTemplate,
      input.seriesCode,
      new Date(),
      input.timeZone,
    );
    if (!templateValidation.ok) throw new CoreError("INVALID_FIELD", templateValidation.reason);
    if (!actor) {
      const before = this.repo.get();
      const after = this.repo.update(input);
      if (before.timeZone !== after.timeZone) this.onTimeZoneChanged?.(after.timeZone);
      return after;
    }
    const updated = this.db.transaction((tx) => {
      const repo = new SettingsRepository(tx, this.ctx);
      const before = repo.get();
      const after = repo.update(input);
      const diff = diffChangedFields(
        before as unknown as Record<string, unknown>,
        after as unknown as Record<string, unknown>,
      );
      if (diff.afterJson) {
        actor.audit.record(tx, {
          action: "settings.update",
          userId: actor.userId,
          entityType: "shop_profile",
          entityId: this.ctx.shopId,
          beforeJson: diff.beforeJson,
          afterJson: diff.afterJson,
        });
      }
      return { before, after };
    });
    if (updated.before.timeZone !== updated.after.timeZone) {
      this.onTimeZoneChanged?.(updated.after.timeZone);
    }
    return updated.after;
  }

  getTheme(): SavedTheme {
    return this.repo.getTheme();
  }

  setTheme(raw: SettingsSetThemeInput): { theme: ThemePreference } {
    return this.repo.setTheme(settingsSetThemeInput.parse(raw).theme);
  }

  /**
   * Warnings, never an error: the computer's zone is not the shop's, or its clock is earlier than the
   * newest saved bill (FR-019a). Billing carries on either way.
   */
  clockCheck(deviceTimeZone: string, now: Date = new Date()): { warnings: ClockWarning[] } {
    const warnings = findClockWarnings({
      deviceTimeZone,
      shopTimeZone: this.repo.get().timeZone,
      nowMs: now.getTime(),
      lastBilledAtMs: this.billClock.lastBilledAt(),
    });
    return { warnings };
  }
}
