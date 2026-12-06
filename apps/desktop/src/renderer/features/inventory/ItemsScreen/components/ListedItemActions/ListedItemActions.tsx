import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import { ItemRowActions } from "../ItemRowActions";
import { toListedItem } from "../../listedItems";
import type { IListedItemActionsProps } from "./types";

/** One listed item's actions, each opening its dialog; Deactivate and Reactivate save at once. */
export function ListedItemActions({ row, dialogs, onChanged }: IListedItemActionsProps) {
  const toast = useToast();
  const item = toListedItem(row);

  async function toggleActive() {
    try {
      await call("items.update", { id: row.id, active: row.isActive === false });
      onChanged();
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
    }
  }

  return (
    <ItemRowActions
      item={item}
      onEdit={() => dialogs.openEdit(item)}
      onAdjust={() => dialogs.openAdjust(item)}
      onUnits={() => dialogs.openRowDialog({ kind: "units", item })}
      onMerge={() => dialogs.openRowDialog({ kind: "merge", item })}
      onNames={() => dialogs.openRowDialog({ kind: "names", item })}
      onHistory={() => dialogs.openRowDialog({ kind: "history", item })}
      onAddVariants={() => dialogs.openRowDialog({ kind: "addVariants", item })}
      onToggleActive={() => void toggleActive()}
    />
  );
}
