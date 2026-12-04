import type { IFamily } from "@shopos/core";

export interface INewFamilyDialogProps {
  onClose: () => void;
  onSaved: (family: IFamily) => void;
}
