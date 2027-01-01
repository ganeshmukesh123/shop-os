import {
  getBrowserStorage,
  readStoredPreference,
} from "../../shared/theme/themePreference/themePreference";
import { useCallback, useEffect, useState, useRef } from "react";
import type { ISessionDisplay } from "@shopos/core";
import { ApiError, call, messageOf } from "../../shared/api/api";
import { uiText } from "../../shared/text/strings";
import type { AccessMode } from "./constants";
import { useIdleLock } from "./useIdleLock";

async function authenticate(mode: AccessMode, form: FormData) {
  const field = (key: string) => String(form.get(key) ?? "");
  const pin = field("pin");
  if (mode === "login" || mode === "unlock") {
    await call(mode === "login" ? "session.signIn" : "session.switchUser", {
      userId: field("account"),
      pin,
    });
    // Initial theme sync may run before a signed-in session can persist preferences.
    void call("settings.getTheme", {})
      .then(({ theme }) => {
        if (theme === null)
          return call("settings.setTheme", { theme: readStoredPreference(getBrowserStorage()) });
      })
      .catch(() => {});
    return "";
  }
  if (pin !== field("confirm")) throw new Error(uiText.access.mismatch);
  if (mode === "setup")
    return (await call("session.setupOwner", { name: field("name"), pin })).recoveryCode;
  return (await call("session.recoverOwner", { recoveryCode: field("recovery"), newPin: pin }))
    .newRecoveryCode;
}
function modeFor(state: ISessionDisplay | null, recover: boolean): AccessMode {
  if (state?.needsSetup) return "setup";
  if (recover) return "recover";
  return state?.isLocked ? "unlock" : "login";
}
function useCounterState() {
  const [state, setState] = useState<ISessionDisplay | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setState(await call("session.current", {}));
    } catch (reason) {
      setState(null);
      setError(messageOf(reason));
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const end = useCallback(
    async (command: "session.lock" | "session.signOut") => {
      setState((current) => (current ? { ...current, isLocked: true } : null));
      try {
        await call(command, {});
        await refresh();
      } catch (reason) {
        setError(messageOf(reason));
      }
    },
    [refresh],
  );
  useIdleLock(!!state?.user && !state.isLocked, end);
  return {
    state,
    error,
    setError,
    refresh,
    end,
    clear: () => setState(null),
    clearError: () => setError(""),
  };
}
function describeError(reason: unknown) {
  if (!(reason instanceof ApiError)) return messageOf(reason);
  if (reason.code === "USER_LOCKED") {
    const until = (reason.details as { until?: number } | undefined)?.until;
    if (typeof until === "number" && Number.isFinite(until))
      return uiText.access.retryIn(Math.max(1, Math.ceil((until - Date.now()) / 1000)));
  }
  if (reason.code !== "WRONG_PIN") return messageOf(reason);
  const attempts = (reason.details as { attemptsLeft?: number } | undefined)?.attemptsLeft;
  if (!attempts) return reason.message;
  const hint = attempts === 1 ? uiText.access.lastAttempt : `${attempts} ${uiText.access.attempts}`;
  return `${reason.message} ${hint}.`;
}
function useSubmission() {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  return { inFlight, busy, setBusy };
}
export function useAccess() {
  const counter = useCounterState();
  const { state, clear, setError, refresh } = counter;
  const [recover, setRecover] = useState(false);
  const [code, setCode] = useState("");
  const { inFlight, busy, setBusy } = useSubmission();
  const mode = modeFor(state, recover);
  async function submit(form: FormData) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const recovery = await authenticate(mode, form);
      setRecover(false);
      setCode(recovery);
      if (!recovery) await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return {
    ...counter,
    mode,
    code,
    busy,
    submit,
    toggle: () => {
      setRecover(!recover);
      setError("");
    },
    saved: () => {
      setCode("");
      clear();
      void refresh();
    },
    print: () => window.print(),
  };
}
