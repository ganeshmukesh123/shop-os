import type { IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../../../ItemActionsMenu";

export interface IFamilyGridProps {
  familyId: string;
  /** Changes after any save on the screen, so stock and prices are read again */
  refreshKey: number;
  handlersFor: (item: IItem) => IItemActionHandlers;
}
