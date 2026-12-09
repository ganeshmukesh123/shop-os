import { useState } from "react";
import type { IItem } from "@shopos/core";
import type { IItemRowDialog } from "../../components/ItemRowDialog";
import type { IItemsScreenDialogs } from "./types";

/** The Items screen's open dialog: item form, adjust stock or a row dialog (spec 021). */
export function useItemsScreenDialogs(): IItemsScreenDialogs {
  const [form, setForm] = useState<{ item?: IItem } | null>(null);
  const [adjusting, setAdjusting] = useState<IItem | null>(null);
  const [rowDialog, setRowDialog] = useState<IItemRowDialog | null>(null);
  const [editingFamilyId, setEditingFamilyId] = useState<string | null>(null);
  return {
    form,
    adjusting,
    rowDialog,
    editingFamilyId,
    openAdd: () => setForm({}),
    openEdit: (item) => setForm({ item }),
    openAdjust: setAdjusting,
    openRowDialog: setRowDialog,
    openEditFamily: setEditingFamilyId,
    closeEditFamily: () => setEditingFamilyId(null),
    closeForm: () => setForm(null),
    closeAdjust: () => setAdjusting(null),
    // A save that returns late closes only its own dialog, never one opened since
    closeRowDialog: (onlyIf) =>
      setRowDialog((current) => (onlyIf === undefined || current === onlyIf ? null : current)),
  };
}
