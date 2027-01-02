import { z } from "zod";
import type { ICashCommands } from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
import { cmd, none } from "./command";

const openInput = z.object({ openingFloatPaise: z.number().int().min(0) }).strict();
const outInput = z
  .object({
    kind: z.enum(["expense", "drop"]),
    amountPaise: z.number().int().min(1),
    note: z.string().max(200),
  })
  .strict();
const inInput = z
  .object({
    amountPaise: z.number().int().min(1),
    note: z.string().max(200),
  })
  .strict();
const closeInput = z
  .object({
    denominations: z.record(z.string(), z.number().int().min(0)),
    declaredPaise: z.number().int().min(0).optional(),
    varianceReason: z.string().max(200).optional(),
  })
  .strict();
const summaryInput = z
  .object({
    businessDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    counterCode: z.string().min(1).max(16).optional(),
  })
  .strict();

export function cashHandlers(guard: CommandGuard): Pick<Handlers, keyof ICashCommands> {
  return {
    "cash.open": cmd<"cash.open">(openInput, (input: ICashCommands["cash.open"][0]) =>
      guard.cash.open(input.openingFloatPaise),
    ),
    "cash.current": cmd<"cash.current">(none(), () => guard.cash.current()),
    "cash.out": cmd<"cash.out">(outInput, (input: ICashCommands["cash.out"][0]) =>
      guard.cash.cashOut(input),
    ),
    "cash.in": cmd<"cash.in">(inInput, (input: ICashCommands["cash.in"][0]) =>
      guard.cash.cashIn(input),
    ),
    "cash.startCount": cmd<"cash.startCount">(none(), () => guard.cash.startCount()),
    "cash.cancelCount": cmd<"cash.cancelCount">(none(), () => guard.cash.cancelCount()),
    "cash.close": cmd<"cash.close">(closeInput, (input: ICashCommands["cash.close"][0]) =>
      guard.cash.close(input),
    ),
    "dayClose.summary": cmd<"dayClose.summary">(
      summaryInput,
      (input: ICashCommands["dayClose.summary"][0]) => guard.dayClose.summary(input),
    ),
  };
}
