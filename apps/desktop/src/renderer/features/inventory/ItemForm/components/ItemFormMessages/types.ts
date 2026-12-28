import type { IItem } from "@shopos/core";

export interface IItemFormMessagesProps {
  /** What to fix, or why the save failed: one message each. */
  errors: string[];
  errorsId?: string;
  /** Existing items with the same name. */
  duplicateItems: IItem[];
  duplicateId?: string;
}
