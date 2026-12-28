import { AdjustStockDialog } from "../../../AdjustStockDialog";
import { EditFamilyDialog } from "../../../../items/EditFamilyDialog";
import { ItemForm } from "../../../ItemForm";
import { ListedRowDialog } from "./components/ListedRowDialog";
import type { IItemsScreenDialogsProps } from "./types";

/** The Items screen's dialogs: the item form, adjust stock, the row dialogs and Edit family. */
export function ItemsScreenDialogs({ dialogs, onChanged }: IItemsScreenDialogsProps) {
  const { form, adjusting, rowDialog, editingFamily } = dialogs;
  const closeThenReload = (close: () => void) => () => {
    close();
    onChanged();
  };
  return (
    <>
      {form && (
        <ItemForm
          item={form.item}
          onClose={dialogs.closeForm}
          onDone={closeThenReload(dialogs.closeForm)}
        />
      )}
      {rowDialog && (
        <ListedRowDialog
          rowDialog={rowDialog}
          onClose={dialogs.closeRowDialog}
          onChanged={onChanged}
        />
      )}
      {adjusting && (
        <AdjustStockDialog
          item={adjusting}
          onClose={dialogs.closeAdjust}
          onDone={closeThenReload(dialogs.closeAdjust)}
        />
      )}
      {editingFamily !== null && (
        <EditFamilyDialog
          familyId={editingFamily.familyId}
          onClose={() => dialogs.closeEditFamily()}
          onSaved={closeThenReload(() => dialogs.closeEditFamily(editingFamily))}
        />
      )}
    </>
  );
}
