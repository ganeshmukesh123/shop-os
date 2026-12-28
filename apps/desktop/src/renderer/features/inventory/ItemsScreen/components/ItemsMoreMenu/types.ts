import type { IFamily, ILikelyDuplicate } from "@shopos/core";

/** One tool under the Items screen's More menu. */
export type ItemsTool = "newFamily" | "import" | "labels" | "dataIssues" | "mergeLog";

/** What the Items screen does after a tool saves something. */
export interface IItemsToolActions {
  /** Items were imported: reload the list */
  onImported: () => void;
  /** A merge was reversed: reload the list */
  onReversed: () => void;
  onFamilySaved: (family: IFamily) => void;
  /** The owner chose an existing item over a likely duplicate (T050) */
  onOpenExisting: (duplicate: ILikelyDuplicate) => void;
}

export type IItemsMoreMenuProps = IItemsToolActions;

/** One entry of the More menu: the tool and its label. */
export interface IItemsToolEntry {
  tool: ItemsTool;
  label: string;
}
