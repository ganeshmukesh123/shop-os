/** Recompute local midnight after each scan so daylight-saving changes cannot accumulate. */
export function scheduleAudit(scan: (stopped: () => boolean) => Promise<unknown>) {
  let stopped = false;
  let timer = setTimeout(() => void run(), 0);
  async function run() {
    try {
      await scan(() => stopped);
    } catch (error) {
      const code = error instanceof Error && "code" in error ? error.code : undefined;
      console.error(
        "Audit verification failed to run.",
        typeof code === "string" && /^SQLITE_[A-Z_]+$/.test(code) ? code : "UNKNOWN",
      );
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
