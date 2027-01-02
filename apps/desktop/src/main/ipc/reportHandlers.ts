import { z } from "zod";
import type { IReportCommands } from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
import { cmd, none } from "./command";

const attachmentInput = z
  .object({
    bytesBase64: z.string().min(1),
    mimeType: z.string().max(80).optional(),
    fileName: z.string().max(180).optional(),
  })
  .strict();

const createInput = z
  .object({
    screen: z.string().min(1).max(80),
    text: z.string().max(1000).optional(),
    photoFilePath: z.string().min(1).max(1000).optional(),
    photoData: attachmentInput.optional(),
    voiceRecording: attachmentInput.optional(),
  })
  .strict();

const statusSchema = z.enum(["new", "seen", "done"]);

const listInput = z.object({ status: statusSchema.optional() }).strict();

const setStatusInput = z.object({ id: z.string().min(1).max(80), status: statusSchema }).strict();

const exportInput = z.object({ filePath: z.string().min(1).max(1000) }).strict();

export function reportHandlers(guard: CommandGuard): Pick<Handlers, keyof IReportCommands> {
  return {
    "reports.create": cmd<"reports.create">(
      createInput,
      (input: IReportCommands["reports.create"][0]) => guard.reports.create(input),
    ),
    "reports.list": cmd<"reports.list">(listInput, (input: IReportCommands["reports.list"][0]) =>
      guard.reports.list(input.status),
    ),
    "reports.setStatus": cmd<"reports.setStatus">(
      setStatusInput,
      (input: IReportCommands["reports.setStatus"][0]) =>
        guard.reports.setStatus(input.id, input.status),
    ),
    "reports.export": cmd<"reports.export">(
      exportInput,
      (input: IReportCommands["reports.export"][0]) => guard.reports.exportZip(input.filePath),
    ),
    "reports.armMicrophone": cmd<"reports.armMicrophone">(none(), () =>
      guard.reports.armMicrophone(),
    ),
  };
}
