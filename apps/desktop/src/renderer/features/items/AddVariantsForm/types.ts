import type { IVariant } from "@shopos/core";

export interface IAddVariantsFormProps {
  familyId: string;
  onClose: () => void;
  onSaved: (variants: IVariant[]) => void;
}
