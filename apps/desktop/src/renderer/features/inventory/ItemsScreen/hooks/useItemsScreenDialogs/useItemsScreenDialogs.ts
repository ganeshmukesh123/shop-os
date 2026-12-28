import { useState } from "react";
import type { IItem } from "@shopos/core";
import type { IItemRowDialog } from "../../components/ItemRowDialog";
import type { IEditFamilyDialogSession, IItemsScreenDialogs } from "./types";

/** The Items screen's open dialog: item form, adjust stock or a row dialog (spec 021). */
export function useItemsScreenDialogs(): IItemsScreenDialogs {
  const [form, setForm] = useState<{ item?: IItem } | null>(null);
  const [adjusting, setAdjusting] = useState<IItem | null>(null);
  const [rowDialog, setRowDialog] = useState<IItemRowDialog | null>(null);
  const [editingFamily, setEditingFamily] = useState<IEditFamilyDialogSession | null>(null);
  return {
    form,
    adjusting,
    rowDialog,
    editingFamily,
    openAdd: () => setForm({}),
    openEdit: (item) => setForm({ item }),
    openAdjust: setAdjusting,
    openRowDialog: setRowDialog,
    openEditFamily: (familyId) => setEditingFamily({ familyId }),
    // A save that returns late closes only its own dialog, never one opened since (T100)
    closeEditFamily: (onlyIf) =>
      setEditingFamily((current) => (onlyIf === undefined || current === onlyIf ? null : current)),
    closeForm: () => setForm(null),
    closeAdjust: () => setAdjusting(null),
    closeRowDialog: (onlyIf) =>
      setRowDialog((current) => (onlyIf === undefined || current === onlyIf ? null : current)),
  };
}
