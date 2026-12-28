import type { FamilyKind, IBrand, ICategory, IUnit } from "@shopos/core";

export interface IFamilyHeaderFieldsProps {
  name: string;
  kind: FamilyKind;
  categoryId: string;
  brandId: string;
  unit: string;
  categories: readonly ICategory[];
  brands: readonly IBrand[];
  units: readonly IUnit[];
  setName: (name: string) => void;
  setKind: (kind: FamilyKind) => void;
  setCategoryId: (categoryId: string) => void;
  setBrandId: (brandId: string) => void;
  setUnit: (unit: string) => void;
  /** A refused save found the name or the unit wrong */
  isNameInvalid?: boolean;
  isUnitInvalid?: boolean;
  /** The DOM id of the form's validation message for aria-describedby */
  errorId?: string;
}
