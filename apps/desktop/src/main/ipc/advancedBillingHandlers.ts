import {
  billsPriceInput,
  heldHoldInput,
  heldRecallInput,
  type IAdvancedBillingCommands,
} from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
import { cmd, none } from "./command";

type AdvancedBillingHandlerMap = Pick<Handlers, keyof IAdvancedBillingCommands>;

export function advancedBillingHandlers(guard: CommandGuard): AdvancedBillingHandlerMap {
  return {
    "bills.price": cmd<"bills.price">(billsPriceInput, (input) =>
      guard.priceLines.priceLines(input),
    ),
    "held.hold": cmd<"held.hold">(heldHoldInput, (input) => guard.heldBills.hold(input)),
    "held.list": cmd<"held.list">(none(), () => guard.heldBills.list()),
    "held.recall": cmd<"held.recall">(heldRecallInput, (input) => guard.heldBills.recall(input)),
  };
}
