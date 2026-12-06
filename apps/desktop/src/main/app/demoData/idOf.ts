import { CoreError } from "@shopos/core";
import type { DemoItemIds } from "./types";

/** The id of a demo item by its screen name; a typo in the demo data fails loudly at seed time. */
export function idOf(itemIds: DemoItemIds, itemName: string): string {
  const itemId = itemIds.get(itemName);
  const isMissing = itemId === undefined;
  if (isMissing) {
    throw new CoreError("NOT_FOUND", `Demo data names an item that was not created: ${itemName}`);
  }
  return itemId;
}
