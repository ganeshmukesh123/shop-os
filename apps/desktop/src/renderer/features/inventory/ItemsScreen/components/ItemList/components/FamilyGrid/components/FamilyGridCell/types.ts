import type { IGridCell, IItem } from "@shopos/core";
import type { StatusRole } from "../../../../../../../../../shared/components/status.types";
import type { IItemActionHandlers } from "../../../../../ItemActionsMenu";

export interface IFamilyGridCellProps {
  cell: IGridCell;
  item: IItem;
  /** "APX2 4 L": the cell's row and column values */
  place: string;
  row: number;
  column: number;
  isFocusedFirst: boolean;
  handlers: IItemActionHandlers;
}

/** A status shown as a word in a badge beside the cell. */
export interface ICellStatus {
  word: string;
  role: StatusRole;
}
