import { vi } from "vitest";
import { scheduleLedgerVerify } from "./scheduleLedgerVerify";

describe("scheduleLedgerVerify (T048)", () => {
  it("runs on startup, schedules successive local midnights, handles DST & zone changes, rechecks on wake without overlapping, and clears on stop", async () => {
    // Fake clock & manual one-shot timer queue.
    let currentMs = new Date("2026-03-07T22:00:00-05:00").getTime(); // 2 hours before midnight in America/New_York
    let shopZone = "America/New_York";
    let nextTimerId = 1;
    const pending = new Map<number, { fireAt: number; callback: () => void }>();
    const resumeHook: { listener: (() => void) | null } = { listener: null };

    const verifyCalls: string[] = [];
    let releaseSlowStartup: (() => void) | null = null;
    let slowFirstRun = true;

    const scheduler = scheduleLedgerVerify({
      verify: () => {
        verifyCalls.push(`${new Date(currentMs).toISOString()}|${shopZone}`);
        if (slowFirstRun) {
          slowFirstRun = false;
          return new Promise<void>((resolve) => {
            releaseSlowStartup = resolve;
          });
        }
        return undefined;
      },
      getTimeZone: () => shopZone,
      now: () => currentMs,
      setTimer: (callback, delayMs) => {
        const id = nextTimerId++;
        pending.set(id, { fireAt: currentMs + delayMs, callback });
        return id as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimer: (handle) => {
        pending.delete(handle as unknown as number);
      },
      onResume: (listener) => {
        resumeHook.listener = listener;
        return () => {
          resumeHook.listener = null;
        };
      },
    });

    const fireDueTimers = async () => {
      const due = [...pending.entries()].filter(([, entry]) => entry.fireAt <= currentMs);
      for (const [id, entry] of due) {
        pending.delete(id);
        entry.callback();
      }
      await Promise.resolve();
      await Promise.resolve();
    };

    // 1. Startup timer fires at 0ms; wake during startup run MUST NOT overlap.
    expect(pending.size).toBe(1);
    await fireDueTimers();
    expect(verifyCalls).toHaveLength(1);
    resumeHook.listener?.();
    await Promise.resolve();
    expect(verifyCalls).toHaveLength(1);

    // Finish startup -> arms one-shot timer for midnight 2026-03-08 00:00 EST (2 hours ahead).
    releaseSlowStartup!();
    await Promise.resolve();
    await Promise.resolve();
    expect(pending.size).toBe(1);
    const firstMidnightTarget = [...pending.values()][0]!.fireAt;
    expect(firstMidnightTarget - currentMs).toBe(2 * 3_600_000);

    // 2. Advance to 2026-03-08 00:00 EST (US spring-forward DST day -> next midnight is 23h away, NOT 24h!).
    currentMs = firstMidnightTarget;
    await fireDueTimers();
    expect(verifyCalls).toHaveLength(2);
    const dstNextMidnightTarget = [...pending.values()][0]!.fireAt;
    expect(dstNextMidnightTarget - currentMs).toBe(23 * 3_600_000);

    // 3. Change shop time zone to Asia/Kolkata while timer is pending -> timer replaced cleanly.
    shopZone = "Asia/Kolkata";
    scheduler.rescheduleForTimeZoneChange();
    expect(pending.size).toBe(1);
    const kolkataMidnightTarget = [...pending.values()][0]!.fireAt;
    expect(kolkataMidnightTarget).not.toBe(dstNextMidnightTarget);

    // 4. Advance past Kolkata midnight while sleeping, then trigger wake -> runs once immediately.
    currentMs = kolkataMidnightTarget + 5 * 60_000;
    resumeHook.listener?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(verifyCalls).toHaveLength(3);

    // Wake again on the same business date -> does NOT re-run verify.
    currentMs += 60_000;
    resumeHook.listener?.();
    await Promise.resolve();
    expect(verifyCalls).toHaveLength(3);

    // 5. Stop clears pending timer and detaches resume listener.
    const spyStop = vi.fn();
    scheduler.stop();
    expect(pending.size).toBe(0);
    expect(resumeHook.listener).toBeNull();
    expect(spyStop).not.toHaveBeenCalled();
  });
});
