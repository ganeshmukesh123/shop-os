import { businessDateOf, msUntilNextLocalMidnight } from "@shopos/core";

export interface IScheduleLedgerVerifyOptions {
  verify: () => unknown | Promise<unknown>;
  getTimeZone: () => string;
  now?: () => number;
  setTimer?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
  onResume?: (listener: () => void) => () => void;
}

export interface ILedgerVerifyScheduler {
  rescheduleForTimeZoneChange: () => void;
  handleWake: () => void;
  stop: () => void;
}

/**
 * Independent startup + nightly shop-timezone `ledger.verify` scheduler (spec 004 T048).
 * - Runs once on startup without blocking or overlapping with wake/nightly triggers.
 * - Uses a one-shot timer for the next local midnight in the shop's configured time zone,
 *   recalculated from current time and zone after every run (never +24h).
 * - Replaces pending timer on time-zone change, rechecks on OS wake, and clears on quit.
 */
export function scheduleLedgerVerify(
  options: IScheduleLedgerVerifyOptions,
): ILedgerVerifyScheduler {
  const now = options.now ?? (() => Date.now());
  const setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs));
  const clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle));

  let stopped = false;
  let isRunning = false;
  let lastVerifiedDate: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let detachResume: (() => void) | null = null;

  function clearPendingTimer(): void {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  }

  function armNextMidnightTimer(): void {
    clearPendingTimer();
    if (stopped) return;
    const delayMs = msUntilNextLocalMidnight(now(), options.getTimeZone());
    timer = setTimer(() => {
      timer = null;
      void runVerify();
    }, delayMs);
  }

  async function runVerify(): Promise<void> {
    if (stopped || isRunning) return;
    isRunning = true;
    clearPendingTimer();
    try {
      await options.verify();
      lastVerifiedDate = businessDateOf(now(), options.getTimeZone());
    } catch (caughtError) {
      console.error(
        "Ledger balance verification failed.",
        caughtError instanceof Error ? caughtError.message : String(caughtError),
      );
    } finally {
      isRunning = false;
      if (!stopped) armNextMidnightTimer();
    }
  }

  function handleWake(): void {
    if (stopped || isRunning) return;
    const currentDate = businessDateOf(now(), options.getTimeZone());
    if (lastVerifiedDate !== null && currentDate !== lastVerifiedDate) {
      void runVerify();
    } else {
      armNextMidnightTimer();
    }
  }

  function rescheduleForTimeZoneChange(): void {
    if (stopped || isRunning) return;
    armNextMidnightTimer();
  }

  function stop(): void {
    stopped = true;
    clearPendingTimer();
    detachResume?.();
    detachResume = null;
  }

  if (options.onResume) {
    detachResume = options.onResume(handleWake);
  }

  // Independent startup check (one-shot at 0ms, guarded by isRunning against wake overlap).
  timer = setTimer(() => {
    timer = null;
    void runVerify();
  }, 0);

  return { rescheduleForTimeZoneChange, handleWake, stop };
}
