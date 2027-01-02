import { z } from "zod";
import type { IAuditCommands } from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
import { cmd, none } from "./command";

const listInput = z
  .object({
    from: z.number().int().optional(),
    to: z.number().int().optional(),
    userId: z.string().min(1).max(80).optional(),
    action: z.string().min(1).max(80).optional(),
    entityType: z.string().min(1).max(60).optional(),
    entityId: z.string().min(1).max(120).optional(),
    limit: z.number().int().min(1).max(500),
    offset: z.number().int().min(0),
  })
  .strict();

const exportInput = z
  .object({
    from: z.number().int(),
    to: z.number().int(),
    filePath: z.string().min(1).max(1000),
  })
  .strict();

export function auditHandlers(guard: CommandGuard): Pick<Handlers, keyof IAuditCommands> {
  return {
    "audit.list": cmd<"audit.list">(listInput, (input: IAuditCommands["audit.list"][0]) =>
      guard.audit.list(input),
    ),
    "audit.verify": cmd<"audit.verify">(none(), () => guard.audit.verifySummary()),
    "audit.export": cmd<"audit.export">(exportInput, (input: IAuditCommands["audit.export"][0]) => {
      const userId = guard.session.current().user?.id ?? "system";
      return guard.audit.exportLog(input, userId);
    }),
  };
}
