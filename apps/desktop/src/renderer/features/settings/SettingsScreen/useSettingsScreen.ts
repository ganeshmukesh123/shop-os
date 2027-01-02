import { useCallback, useEffect, useState } from "react";
import type { IBackupStatus, IShopProfile } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { useToast } from "../../../shared/components/Toast";
import { IDLE_LOCK_CHANGED_EVENT } from "../../control/useIdleLock";
import { uiText } from "../../../shared/text/strings";

/** What the Settings screen shows and does: read the profile and backup status, save, back up. */
export function useSettingsScreen() {
  const toast = useToast();
  const [shopProfile, setShopProfile] = useState<IShopProfile | null>(null);
  const [status, setStatus] = useState<IBackupStatus | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);

  const refresh = useCallback(async () => {
    setShopProfile(await call("settings.get", {}));
    setStatus(await call("backup.status", {}));
  }, []);
  useEffect(() => {
    refresh().catch((caughtError) => toast("error", messageOf(caughtError)));
  }, [refresh, toast]);

  const change = (patch: Partial<IShopProfile>) =>
    setShopProfile((current) => (current ? { ...current, ...patch } : current));

  async function save(profileToSave: IShopProfile) {
    try {
      setShopProfile(await call("settings.update", profileToSave));
      window.dispatchEvent(new Event(IDLE_LOCK_CHANGED_EVENT));
      toast("success", uiText.settings.saved);
      setStatus(await call("backup.status", {}));
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
    }
  }

  async function chooseFolder(profile: IShopProfile) {
    const { path } = await call("system.pickFolder", {});
    if (!path) return;
    const withFolder = { ...profile, backupFolder: path };
    setShopProfile(withFolder);
    await save(withFolder);
  }

  async function backUpNow() {
    setIsBackingUp(true);
    try {
      await call("backup.run", {});
      toast("success", uiText.settings.backupOk);
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
    } finally {
      setIsBackingUp(false);
      setStatus(await call("backup.status", {}));
    }
  }

  return { toast, shopProfile, status, isBackingUp, change, save, chooseFolder, backUpNow };
}
