import { useCallback, useEffect, useState } from "react";
import type { IUserProfile } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import {
  formatBpInput,
  formatPaiseInput,
  parsePercentToBp,
  parseRupeesToPaise,
} from "../discountInputs";
import type { IUserDraft } from "./types";

const EMPTY_DRAFT: IUserDraft = {
  name: "",
  role: "counter",
  pin: "",
  discountPercent: "",
  discountRupees: "",
};

function toDraft(user: IUserProfile): IUserDraft {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    pin: "",
    discountPercent: formatBpInput(user.discountLimitBp),
    discountRupees: formatPaiseInput(user.discountLimitPaise),
  };
}

export function useUsers() {
  const toast = useToast();
  const [users, setUsers] = useState<IUserProfile[] | null>(null);
  const [draft, setDraft] = useState<IUserDraft | null>(null);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPinText, setResetPinText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await call("users.list", {});
      setUsers(response.users);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startCreate = () => {
    setErrorText("");
    setResetUserId(null);
    setDraft(EMPTY_DRAFT);
  };

  const startEdit = (user: IUserProfile) => {
    setErrorText("");
    setResetUserId(null);
    setDraft(toDraft(user));
  };

  const updateDraft = (patch: Partial<IUserDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const saveDraft = async () => {
    if (!draft) return;
    setErrorText("");
    setIsBusy(true);
    try {
      const discountLimitBp = parsePercentToBp(draft.discountPercent);
      const discountLimitPaise = parseRupeesToPaise(draft.discountRupees);
      const payload =
        draft.id !== undefined
          ? {
              id: draft.id,
              name: draft.name,
              role: draft.role,
              discountLimitBp,
              discountLimitPaise,
            }
          : {
              name: draft.name,
              role: draft.role,
              pin: draft.pin,
              discountLimitBp,
              discountLimitPaise,
            };
      await call("users.save", payload);
      setDraft(null);
      await load();
      toast("success", uiText.controlAdmin.users.saved);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const toggleActive = async (user: IUserProfile) => {
    setErrorText("");
    setIsBusy(true);
    try {
      await call("users.setActive", { id: user.id, active: !user.isActive });
      await load();
      toast("success", uiText.controlAdmin.users.statusChanged);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const submitResetPin = async () => {
    if (!resetUserId) return;
    setErrorText("");
    setIsBusy(true);
    try {
      await call("users.resetPin", { id: resetUserId, pin: resetPinText });
      setResetUserId(null);
      setResetPinText("");
      toast("success", uiText.controlAdmin.users.pinReset);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    users,
    draft,
    resetUserId,
    resetPinText,
    errorText,
    isBusy,
    startCreate,
    startEdit,
    cancelForm: () => setDraft(null),
    updateDraft,
    saveDraft,
    toggleActive,
    startResetPin: (userId: string) => {
      setErrorText("");
      setDraft(null);
      setResetUserId(userId);
      setResetPinText("");
    },
    cancelResetPin: () => setResetUserId(null),
    setResetPinText,
    submitResetPin,
  };
}
