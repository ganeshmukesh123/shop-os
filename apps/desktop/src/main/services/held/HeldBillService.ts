import {
  CoreError,
  heldHoldInput,
  heldRecallInput,
  type HeldHoldInput,
  type HeldRecallInput,
  type IHeldBill,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { HeldBillRepository } from "../../repositories/HeldBillRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";

const MAX_HELD_PER_COUNTER = 10;

export class HeldBillService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  private counterCode(counterOverride?: string): string {
    if (counterOverride) return counterOverride;
    return new SettingsRepository(this.db, this.ctx).get().seriesCode;
  }

  hold(
    raw: HeldHoldInput,
    now: Date = new Date(),
    counterOverride?: string,
  ): { held: IHeldBill; count: number } {
    const input = heldHoldInput.parse(raw);
    const label = input.label?.trim() ? input.label.trim() : null;
    return this.db.transaction((tx) => {
      const counter = counterOverride ?? new SettingsRepository(tx, this.ctx).get().seriesCode;
      const repo = new HeldBillRepository(tx, this.ctx);
      const currentCount = repo.countByCounter(counter);
      if (currentCount >= MAX_HELD_PER_COUNTER) {
        throw new CoreError("HELD_LIMIT_REACHED", "A counter can hold at most 10 bills");
      }
      const held = repo.insert({
        counterCode: counter,
        label,
        payload: input.payload,
        heldAt: now.getTime(),
      });
      return { held, count: currentCount + 1 };
    });
  }

  list(counterOverride?: string): { held: IHeldBill[] } {
    const counter = this.counterCode(counterOverride);
    const held = new HeldBillRepository(this.db, this.ctx).listByCounter(counter);
    return { held };
  }

  recall(raw: HeldRecallInput, counterOverride?: string): { payload: unknown } {
    const input = heldRecallInput.parse(raw);
    return this.db.transaction((tx) => {
      const counter = counterOverride ?? new SettingsRepository(tx, this.ctx).get().seriesCode;
      const popped = new HeldBillRepository(tx, this.ctx).popById(input.id, counter);
      if (!popped) {
        throw new CoreError("NOT_FOUND", "Held bill not found");
      }
      return { payload: popped.payload };
    });
  }
}
