import { AdjustStockDialog } from "../../../AdjustStockDialog";
import { ItemForm } from "../../../ItemForm";
import { ListedRowDialog } from "./components/ListedRowDialog";
import type { IItemsScreenDialogsProps } from "./types";

/** The dialogs the Items screen opens: the item form, adjust stock and the row dialogs. */
export function ItemsScreenDialogs({ dialogs, onChanged }: IItemsScreenDialogsProps) {
  const { form, adjusting, rowDialog } = dialogs;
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
    </>
  );
}
