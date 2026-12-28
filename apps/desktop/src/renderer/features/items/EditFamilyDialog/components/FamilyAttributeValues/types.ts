import type { IFamilyDetail } from "@shopos/core";

export interface IFamilyAttributeValuesProps {
  detail: IFamilyDetail;
  /** The values typed to add, per attribute: { pack_size: "10 L, 20 L" } */
  newValuesText: Readonly<Record<string, string>>;
  /** The last "Show combinations" found nothing the family lacks */
  isNoneNew: boolean;
  onNewValuesChange: (axisKey: string, valuesText: string) => void;
  onShowCombinations: () => void;
}

export interface IAttributeValueFieldProps {
  axisKey: string;
  savedValues: readonly string[];
  valuesText: string;
  onChange: (valuesText: string) => void;
}
