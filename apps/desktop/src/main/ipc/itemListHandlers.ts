import { itemsCountsInput, itemsListRowsInput, type IItemListCommandMap } from "@shopos/core";
import { cmd } from "./command";
import type { Handlers, IServices } from "./handlers";

/** items.counts and items.listRows of spec 021 (contracts/ipc-commands.md). */
export function createItemListHandlers({
  itemList,
}: IServices): Pick<Handlers, keyof IItemListCommandMap> {
  return {
    "items.counts": cmd<"items.counts">(itemsCountsInput, (input) => itemList.counts(input)),
    "items.listRows": cmd<"items.listRows">(itemsListRowsInput, (input) =>
      itemList.listRows(input),
    ),
  };
}
