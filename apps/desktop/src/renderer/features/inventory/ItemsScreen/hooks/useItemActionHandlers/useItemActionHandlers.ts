import type { IItem } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import type { IItemActionHandlers } from "../../components/ItemActionsMenu";
import type { IItemsScreenDialogs } from "../useItemsScreenDialogs";

/**
 * What each action does for one item: open its dialog, or (Deactivate, Reactivate) save at once
 * and reload. Shared by the item row and the family grid's cells (spec 021 FR-011).
 */
export function useItemActionHandlers(
  dialogs: IItemsScreenDialogs,
  onChanged: () => void,
): (item: IItem) => IItemActionHandlers {
  const toast = useToast();

  async function toggleActive(item: IItem) {
    try {
      await call("items.update", { id: item.id, active: item.active === false });
      onChanged();
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
    }
  }

  return (item) => ({
    onEdit: () => dialogs.openEdit(item),
    onAdjust: () => dialogs.openAdjust(item),
    onUnits: () => dialogs.openRowDialog({ kind: "units", item }),
    onMerge: () => dialogs.openRowDialog({ kind: "merge", item }),
    onNames: () => dialogs.openRowDialog({ kind: "names", item }),
    onHistory: () => dialogs.openRowDialog({ kind: "history", item }),
    onAddVariants: () => dialogs.openRowDialog({ kind: "addVariants", item }),
    onToggleActive: () => void toggleActive(item),
  });
}
