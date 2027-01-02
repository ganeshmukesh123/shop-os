import { z } from "zod";
import { APPROVAL_KINDS, type IApprovalCommands } from "@shopos/core";
import type { ApprovalService } from "../services/approvals/ApprovalService";
import type { Handlers } from "./handlers";
import { cmd } from "./command";

const approvalKind = z.enum(APPROVAL_KINDS);
const approvalStatus = z.enum(["requested", "approved", "rejected", "expired", "consumed"]);

const requestInput = z
  .object({
    kind: approvalKind,
    subjectType: z.string().min(1).max(60),
    subjectId: z.string().min(1).max(120),
    subjectFingerprint: z.string().max(128).optional(),
    amountPaise: z.number().int().nullable().optional(),
    detail: z.record(z.string(), z.unknown()),
  })
  .strict();

const decideInput = z
  .object({
    approvalId: z.string().min(1).max(80),
    approverUserId: z.string().min(1).max(80),
    pin: z.string().regex(/^[0-9]{4,6}$/, "Enter 4 to 6 digits."),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().max(200).optional(),
  })
  .strict();

const getInput = z.object({ approvalId: z.string().min(1).max(80) }).strict();

const listInput = z
  .object({
    from: z.number().int().optional(),
    to: z.number().int().optional(),
    status: approvalStatus.optional(),
    kind: approvalKind.optional(),
  })
  .strict();

export function approvalHandlers(
  approvals: ApprovalService,
): Pick<Handlers, keyof IApprovalCommands> {
  return {
    "approvals.request": cmd<"approvals.request">(
      requestInput,
      (input: IApprovalCommands["approvals.request"][0]) => ({
        approval: approvals.request(input),
      }),
    ),
    "approvals.decideAtCounter": cmd<"approvals.decideAtCounter">(
      decideInput,
      async (input: IApprovalCommands["approvals.decideAtCounter"][0]) => ({
        approval: await approvals.decideAtCounter(input),
      }),
    ),
    "approvals.get": cmd<"approvals.get">(
      getInput,
      (input: IApprovalCommands["approvals.get"][0]) => ({
        approval: approvals.get(input.approvalId),
      }),
    ),
    "approvals.list": cmd<"approvals.list">(
      listInput,
      (input: IApprovalCommands["approvals.list"][0]) => ({
        approvals: approvals.list(input),
      }),
    ),
  };
}
