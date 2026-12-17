import type { IGridCell, IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../../../../../ItemActionsMenu";

export interface IFamilyGridSlotProps {
  /** null where the family has no item for this row and column */
  cell: IGridCell | null;
  itemById: ReadonlyMap<string, IItem>;
  place: string;
  row: number;
  column: number;
  firstFocusId: string | null;
  handlersFor: (item: IItem) => IItemActionHandlers;
}
