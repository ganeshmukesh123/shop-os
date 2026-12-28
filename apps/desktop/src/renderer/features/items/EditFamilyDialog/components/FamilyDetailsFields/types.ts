import type { IFamilyDetail, IVariant } from "@shopos/core";
import type { IEditFamilyForm } from "../../types";

/** A category or brand as a choice: its id and name. */
export interface INamedOption {
  id: string;
  name: string;
}

export interface IFamilyDetailsFieldsProps {
  detail: IFamilyDetail;
  form: Pick<IEditFamilyForm, "name" | "categoryId" | "brandId">;
  lists: { categories: readonly INamedOption[]; brands: readonly INamedOption[] };
  onNameChange: (name: string) => void;
  onCategoryChange: (categoryId: string) => void;
  onBrandChange: (brandId: string) => void;
}

export interface IReadOnlyValueProps {
  label: string;
  value: string;
  testId: string;
}

export interface ILockedKindAndUnitProps {
  detail: IFamilyDetail;
}

export interface IPaintSummaryProps {
  variants: readonly IVariant[];
  isPaint: boolean;
}
