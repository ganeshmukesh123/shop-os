import type { FamilyKind, IFamily, ILikelyDuplicate, PetroleumClass } from "@shopos/core";

/** One combination in the preview table, with what the owner typed for it. */
export interface IPreviewRow {
  axes: Record<string, string>;
  axisSignature: string;
  displayName: string;
  isChosen: boolean;
  priceText: string;
  openingText: string;
  /** Spec 002 T090: the HSN as typed, empty when none */
  hsnText: string;
}

/** The boxes of one kept combination that a save refused. */
export interface IPreviewRowIssues {
  isPriceInvalid?: true;
  isOpeningInvalid?: true;
  isHsnInvalid?: true;
}

/** Which header and combination-row fields are invalid against the displayed errors. */
export interface IFamilyFieldIssues {
  isNameInvalid: boolean;
  isUnitInvalid: boolean;
  rowIssues: Record<string, IPreviewRowIssues>;
}

/** Paint, warranty and serial fields, as typed; every kept variant gets them (T079). */
export interface IPaintFields {
  petroleumClass: PetroleumClass | "";
  declaredQtyText: string;
  declaredUom: string;
  tradeLabel: string;
  sealedPackOnly: boolean;
  warrantyText: string;
  isSerialTracked: boolean;
}

export interface IFamilyFormState {
  name: string;
  kind: FamilyKind;
  categoryId: string;
  brandId: string;
  unit: string;
  axisKeys: string[];
  rows: IPreviewRow[];
  paint: IPaintFields;
}

export interface IUseFamilyFormOptions {
  onSaved: (family: IFamily) => void;
}

export interface IFamilyForm extends IFamilyFormState {
  axisValuesText: Record<string, string>;
  axisLimitReason: string | null;
  errors: string[];
  issues: IFamilyFieldIssues;
  isBusy: boolean;
  setName: (name: string) => void;
  setKind: (kind: FamilyKind) => void;
  setCategoryId: (categoryId: string) => void;
  setBrandId: (brandId: string) => void;
  setUnit: (unit: string) => void;
  toggleAxis: (key: string) => void;
  setAxisValuesText: (key: string, valuesText: string) => void;
  preview: () => Promise<void>;
  toggleRow: (axisSignature: string) => void;
  setRowPrice: (axisSignature: string, priceText: string) => void;
  setRowOpening: (axisSignature: string, openingText: string) => void;
  setRowHsn: (axisSignature: string, hsnText: string) => void;
  /** Save, first showing likely duplicates unless the owner chose Save anyway */
  save: (isDuplicateAccepted?: boolean) => Promise<void>;
  duplicates: ILikelyDuplicate[];
  saveAnyway: () => void;
  setPaint: (change: Partial<IPaintFields>) => void;
}
