import type { IGridTab, IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../../../../../ItemActionsMenu";

export interface IFamilyGridTableProps {
  tab: IGridTab;
  itemById: ReadonlyMap<string, IItem>;
  /** The item focused when the grid opens */
  firstFocusId: string | null;
  handlersFor: (item: IItem) => IItemActionHandlers;
}
