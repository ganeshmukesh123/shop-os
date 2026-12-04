import { FamilyForm } from "../../FamilyForm";
import { useCatalogueLists } from "../../hooks/useCatalogueLists";
import type { INewFamilyDialogProps } from "./types";

export function NewFamilyDialog({ onClose, onSaved }: INewFamilyDialogProps) {
  const catalogue = useCatalogueLists(true);
  return <FamilyForm catalogue={catalogue} onClose={onClose} onSaved={onSaved} />;
}
