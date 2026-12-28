import type { IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../../../ItemActionsMenu";

export interface IFamilyGridProps {
  familyId: string;
  /** Changes after any save on the screen, so stock and prices are read again */
  refreshKey: number;
  /** The item to focus first (a search's match); null focuses the first item */
  focusVariantId: string | null;
  /** Bumped on repeated ↓ from search to move focus without remounting the grid */
  focusSeq?: number;
  handlersFor: (item: IItem) => IItemActionHandlers;
}
