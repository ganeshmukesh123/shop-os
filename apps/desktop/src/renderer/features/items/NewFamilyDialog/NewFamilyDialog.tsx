import { FamilyForm } from "../FamilyForm";
import { useCatalogueLists } from "../hooks/useCatalogueLists";
import type { INewFamilyDialogProps } from "./types";

/** The New family form with the shop's lists, opened from the Items screen's More menu (spec 002 US1). */
export function NewFamilyDialog({ onClose, onSaved, onOpenExisting }: INewFamilyDialogProps) {
  const lists = useCatalogueLists(true);
  return (
    <FamilyForm
      categories={lists.categories}
      brands={lists.brands}
      units={lists.units}
      onClose={onClose}
      onOpenExisting={onOpenExisting}
      onSaved={onSaved}
    />
  );
}
