/** A family's details the Edit family form can change (spec 021 data-model FamilyEditInput). */
export interface IFamilyEditDetails {
  name: string;
  categoryId: string | null;
  brandId: string | null;
  spec: Record<string, string>;
}

/** One existing item as the form edits it: price, HSN and whether it is sold. */
export interface IFamilyEditItem {
  variantId: string;
  pricePaise: number;
  hsnCode: string | null;
  isActive: boolean;
}

/** A new combination the form adds; the price is required, opening stock is optional. */
export interface IFamilyEditNewItem {
  axes: Record<string, string>;
  pricePaise: number;
  openingQtyMilli?: number;
  hsnCode?: string | null;
  declaredQtyMilli?: number;
  declaredUom?: string;
}

/** The family as saved, or as the form holds it. */
export interface IFamilyEditState {
  family: IFamilyEditDetails;
  items: IFamilyEditItem[];
}

export interface IFamilyEditDraft extends IFamilyEditState {
  newItems: IFamilyEditNewItem[];
}

export interface IPriceChange {
  variantId: string;
  wasPaise: number;
  nowPaise: number;
}

/** What Save would change; an empty diff writes nothing (research D4). */
export interface IFamilyEditDiff {
  familyChanged: boolean;
  /** Only the details that differ from the saved family */
  familyChanges: Partial<IFamilyEditDetails>;
  priceChanges: IPriceChange[];
  deactivated: string[];
  reactivated: string[];
  hsnChanges: { variantId: string; hsnCode: string | null }[];
  newItems: IFamilyEditNewItem[];
}

/** The counts the form's footer turns into words: "1 price changed · 1 deactivated · 3 new". */
export interface IFamilyEditSummary {
  hasChanges: boolean;
  pricesChanged: number;
  deactivated: number;
  reactivated: number;
  newItems: number;
  /** A renamed family, its other details or an HSN code */
  otherChanges: number;
}

/** Why kind and unit are read-only (research D5). */
export type UnitLockReason = "stockAndBills" | "setAtCreation";
