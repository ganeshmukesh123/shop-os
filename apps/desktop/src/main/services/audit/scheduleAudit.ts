/** Recompute local midnight after each scan so daylight-saving changes cannot accumulate. */
export function scheduleAudit(scan: (stopped: () => boolean) => Promise<unknown>) {
  let stopped = false;
  let timer = setTimeout(() => void run(), 0);
  async function run() {
    try {
      await scan(() => stopped);
    } catch {
      console.error("Audit verification failed to run.");
    }
    if (stopped) return;
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    timer = setTimeout(() => void run(), Math.max(1, midnight.getTime() - Date.now()));
  }
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
