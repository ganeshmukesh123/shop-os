import type { IItemsToolActions, ItemsTool } from "../../types";

export interface IItemsToolDialogProps {
  tool: ItemsTool;
  actions: IItemsToolActions;
  onClose: () => void;
}
