import { useEffect, useState } from "react";
import type { IBarcode, IBarcodeShare, IFamilyDetail, ISearchName, IItem } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

type IEditedName = Pick<ISearchName, "name" | "language" | "kind">;
type IEditedCode = Pick<IBarcode, "code" | "source">;

/** The item's own names and codes out of its family's detail. */
function listsOfItem(detail: IFamilyDetail, itemId: string) {
  const ofItem = <TRow extends { variantId: string }>(rows: TRow[]) =>
    rows.filter((row) => row.variantId === itemId);
  return {
    names: ofItem(detail.searchNames).map(({ name, language, kind }) => ({ name, language, kind })),
    codes: ofItem(detail.barcodes).map(({ code, source }) => ({ code, source })),
  };
}

/**
 * Load the item's search names and barcodes, let the owner edit both lists, and save them with
 * variants.setSearchNames and variants.setBarcodes (spec 002 T049). The commands save whole lists,
 * so nothing is editable or saved until this item's lists have loaded, and editing is off while a
 * save runs (PRD FR-ITM-006: an empty list sent early would wipe the item's names and codes).
 */
export function useItemCodes(item: IItem, onSaved: () => void) {
  const [names, setNames] = useState<IEditedName[]>([]);
  const [codes, setCodes] = useState<IEditedCode[]>([]);
  const [loadedItemId, setLoadedItemId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [sharedWith, setSharedWith] = useState<IBarcodeShare[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Read the item's rows from main when the panel opens; every saved item has a family
  useEffect(() => {
    setLoadedItemId(null);
    if (!item.familyId) return;
    call("families.get", { id: item.familyId })
      .then((detail) => {
        const lists = listsOfItem(detail, item.id);
        setNames(lists.names);
        setCodes(lists.codes);
        setLoadedItemId(item.id);
      })
      .catch((caughtError: unknown) => setError(messageOf(caughtError)));
  }, [item.familyId, item.id]);

  const isEditable = loadedItemId === item.id && !isSaving;
  const save = async () => {
    if (!isEditable) return;
    setIsSaving(true);
    try {
      await call("variants.setSearchNames", { variantIds: [item.id], names });
      const saved = await call("variants.setBarcodes", { variantId: item.id, barcodes: codes });
      setSharedWith(saved.sharedWith);
      setError(null);
      if (saved.sharedWith.length === 0) onSaved();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSaving(false);
    }
  };

  return { names, setNames, codes, setCodes, sharedWith, error, isEditable, save };
}
