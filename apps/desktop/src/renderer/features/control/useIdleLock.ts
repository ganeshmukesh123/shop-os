import { useEffect } from "react";
import { call } from "../../shared/api/api";

export const IDLE_LOCK_CHANGED_EVENT = "shopos:idle-lock-changed";

export function useIdleLock(active: boolean, end: (command: "session.lock") => Promise<void>) {
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let last = -Infinity;
    let timer: ReturnType<typeof setTimeout>;
    const lock = () => {
      if (!disposed) void end("session.lock");
    };
    const sendTouch = () => {
      last = Date.now();
      void call("session.touch", {})
        .then(({ lockAtMs }) => {
          if (disposed) return;
          clearTimeout(timer);
          timer = setTimeout(lock, Math.max(0, lockAtMs - Date.now()));
        })
        .catch(lock);
    };
    const touch = () => {
      const now = Date.now();
      if (now >= last && now - last < 10000) return;
      sendTouch();
    };
    sendTouch();
    const events = ["pointerdown", "keydown", "input", "wheel"];
    events.forEach((name) => window.addEventListener(name, touch, true));
    window.addEventListener(IDLE_LOCK_CHANGED_EVENT, sendTouch);
    return () => {
      disposed = true;
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, touch, true));
      window.removeEventListener(IDLE_LOCK_CHANGED_EVENT, sendTouch);
    };
  }, [active, end]);
}
