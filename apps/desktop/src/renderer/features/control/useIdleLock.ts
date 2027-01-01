import { useEffect } from "react";
import { call } from "../../shared/api/api";

export function useIdleLock(active: boolean, end: (command: "session.lock") => Promise<void>) {
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let last = -Infinity;
    let timer: ReturnType<typeof setTimeout>;
    const lock = () => {
      if (!disposed) void end("session.lock");
    };
    const touch = () => {
      const now = Date.now();
      if (now >= last && now - last < 10000) return;
      last = now;
      void call("session.touch", {})
        .then(({ lockAtMs }) => {
          if (disposed) return;
          clearTimeout(timer);
          timer = setTimeout(lock, Math.max(0, lockAtMs - Date.now()));
        })
        .catch(lock);
    };
    touch();
    const events = ["pointerdown", "keydown", "input", "wheel"];
    events.forEach((name) => window.addEventListener(name, touch, true));
    return () => {
      disposed = true;
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, touch, true));
    };
  }, [active, end]);
}
