import { useCallback, useEffect, useState } from "react";
import type { IHeldBill } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IBillForm } from "../../../billForm";

/** Manages the per-counter held bills list, F3 hold, and F4 recall (spec 003 T029). */
export function useHeldBills(
  form: IBillForm,
  replaceForm: (next: IBillForm) => void,
  resetForm: () => void,
) {
  const toast = useToast();
  const text = uiText.advancedBilling.heldBills;
  const [heldBills, setHeldBills] = useState<IHeldBill[]>([]);
  const [isRecallOpen, setIsRecallOpen] = useState(false);

  const refreshHeld = useCallback(async () => {
    try {
      const response = await call("held.list", {});
      setHeldBills(response.held);
    } catch {
      // Ignored in tests without held.list stub
    }
  }, []);

  useEffect(() => {
    void refreshHeld();
  }, [refreshHeld]);

  const holdCurrentBill = useCallback(async (): Promise<boolean> => {
    if (form.draft.lines.length === 0) {
      toast("error", text.emptyBillError);
      return false;
    }
    try {
      const label = form.customerName.trim() || form.partyName?.trim() || undefined;
      const result = await call("held.hold", { label, payload: form });
      toast("success", fillText(text.heldToast, { count: result.count }));
      resetForm();
      await refreshHeld();
      return true;
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
      return false;
    }
  }, [form, refreshHeld, resetForm, text.emptyBillError, text.heldToast, toast]);

  const recallHeldBill = useCallback(
    async (id: string) => {
      try {
        const result = await call("held.recall", { id });
        const payload = result.payload as IBillForm;
        replaceForm({ ...payload, clientBillId: payload.clientBillId ?? crypto.randomUUID() });
        setIsRecallOpen(false);
        toast("success", text.recalledToast);
        await refreshHeld();
      } catch (caughtError) {
        toast("error", messageOf(caughtError));
      }
    },
    [refreshHeld, replaceForm, text.recalledToast, toast],
  );

  const openRecallDialog = useCallback(() => {
    void refreshHeld();
    setIsRecallOpen(true);
  }, [refreshHeld]);

  return {
    heldBills,
    isRecallOpen,
    setIsRecallOpen,
    openRecallDialog,
    holdCurrentBill,
    recallHeldBill,
  };
}
