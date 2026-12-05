/** A barcode as it was on B before a merge moved it to the survivor. */
export interface IMovedBarcode {
  table: "item_barcode";
  id: string;
  variantId: string;
  code: string;
  source: string;
}

/** A search name as it was on B before a merge moved it to the survivor. */
export interface IMovedSearchName {
  table: "item_search_name";
  id: string;
  variantId: string;
  name: string;
  language: string;
  kind: string;
}

/** A moved row, logged in full so a reversal can restore it even if A edited or replaced it. */
export type MovedCodeRow = IMovedBarcode | IMovedSearchName;
