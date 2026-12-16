import type { IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../ItemActionsMenu";

export interface IItemRowActionsProps extends IItemActionHandlers {
  item: IItem;
}
