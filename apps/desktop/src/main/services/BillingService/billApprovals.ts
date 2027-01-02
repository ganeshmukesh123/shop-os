import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
  CoreError,
  effectiveDiscountLimit,
  lineApprovalFingerprint,
  permissionMode,
  type ApprovalKind,
  type PermissionMode,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import { appRole, appUser, itemVariant, rolePermission } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { ApprovalRepository } from "../../repositories/ApprovalRepository";
import type { IApprovalPort } from "../approvals/ApprovalService";
import type { IAuditPort } from "../audit/AuditService";
import type { ICashPort } from "../cash/CashService";

const sha256 = (text: string) => crypto.createHash("sha256").update(text).digest("hex");

export interface IControlActor {
  userId: string;
  approvals: IApprovalPort;
  audit?: IAuditPort;
  cash?: ICashPort;
}

export interface IGatedRequirement {
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  subjectFingerprint?: string;
  amountPaise: number | null;
  detail: Record<string, unknown>;
}

interface IPricedBillLine {
  draftLineKey?: string;
  itemId: string;
  itemName: string;
  quantityMilli: number;
  ratePaise: number;
  lineDiscountPaise: number;
  amountPaise: number;
  unitCostPaise?: number | null;
  approvalId?: string | null;
}

interface IIndexedGatedRequirement extends IGatedRequirement {
  lineIndex?: number;
  explicitApprovalId?: string | null;
}

function getPermissionGrant(tx: Handle, ctx: ICtx, userId: string, permission: string) {
  return tx
    .select({ mode: rolePermission.mode, thresholdPaise: rolePermission.thresholdPaise })
    .from(appUser)
    .innerJoin(rolePermission, eq(rolePermission.roleId, appUser.roleId))
    .where(
      and(
        eq(appUser.id, userId),
        eq(appUser.shopId, ctx.shopId),
        eq(rolePermission.shopId, ctx.shopId),
        eq(rolePermission.permission, permission),
      ),
    )
    .get();
}

function getUserDiscountCaps(tx: Handle, ctx: ICtx, userId: string) {
  return tx
    .select({
      roleBp: appRole.discountLimitBp,
      rolePaise: appRole.discountLimitPaise,
      userBp: appUser.discountLimitBp,
      userPaise: appUser.discountLimitPaise,
    })
    .from(appUser)
    .innerJoin(appRole, eq(appRole.id, appUser.roleId))
    .where(and(eq(appUser.id, userId), eq(appUser.shopId, ctx.shopId)))
    .get();
}

function collectBelowCostRequirements(
  tx: Handle,
  ctx: ICtx,
  userId: string,
  lines: readonly IPricedBillLine[],
): IIndexedGatedRequirement[] {
  const grant = getPermissionGrant(tx, ctx, userId, "bill.below_cost");
  const mode = (grant?.mode ?? "deny") as PermissionMode;
  const required: IIndexedGatedRequirement[] = [];

  lines.forEach((line, lineIndex) => {
    let costPerUnit = line.unitCostPaise ?? null;
    if (line.unitCostPaise === undefined) {
      const variant = tx
        .select({ purchasePricePaise: itemVariant.purchasePricePaise })
        .from(itemVariant)
        .where(and(eq(itemVariant.id, line.itemId), eq(itemVariant.shopId, ctx.shopId)))
        .get();
      costPerUnit = variant?.purchasePricePaise ?? null;
    }
    if (costPerUnit === null || costPerUnit <= 0) return;
    const costTotalPaise = Math.round((line.quantityMilli * costPerUnit) / 1000);
    if (line.ratePaise >= costPerUnit && line.amountPaise >= costTotalPaise) return;
    if (mode === "deny") {
      throw new CoreError("PERMISSION_DENIED", "Below-cost sales are not allowed for your role.");
    }
    if (mode === "allow") return;
    required.push({
      kind: "below_cost",
      subjectType: "bill_line",
      subjectId: line.draftLineKey ?? String(lineIndex),
      subjectFingerprint: lineApprovalFingerprint(
        {
          variantId: line.itemId,
          unitPricePaise: line.ratePaise,
          quantityMilli: line.quantityMilli,
          lineDiscountPaise: line.lineDiscountPaise,
        },
        sha256,
      ),
      amountPaise: line.amountPaise,
      detail: {
        item: line.itemName,
        amountPaise: line.amountPaise,
        costTotalPaise,
      },
      lineIndex,
      explicitApprovalId: line.approvalId ?? null,
    });
  });

  return required;
}

function collectDiscountRequirement(
  tx: Handle,
  ctx: ICtx,
  userId: string,
  input: { clientBillId: string; grossTotalPaise: number; totalDiscountPaise: number },
): IGatedRequirement | null {
  if (input.totalDiscountPaise <= 0) return null;
  const grant = getPermissionGrant(tx, ctx, userId, "discount.give");
  if ((grant?.mode ?? "deny") === "deny") {
    throw new CoreError("PERMISSION_DENIED", "Discounts are not allowed for your role.");
  }
  const caps = getUserDiscountCaps(tx, ctx, userId);
  if (!caps) return null;
  const limitPaise = effectiveDiscountLimit(
    { bp: caps.roleBp, paise: caps.rolePaise },
    { bp: caps.userBp, paise: caps.userPaise },
    input.grossTotalPaise,
  );
  if (limitPaise === null || input.totalDiscountPaise <= limitPaise) return null;
  return {
    kind: "over_discount",
    subjectType: "draft_bill",
    subjectId: input.clientBillId,
    amountPaise: input.totalDiscountPaise,
    detail: {
      discountPaise: input.totalDiscountPaise,
      limitPaise,
      grossTotalPaise: input.grossTotalPaise,
    },
  };
}

export function enforceBillApprovals(
  tx: Handle,
  ctx: ICtx,
  options: {
    actor: IControlActor;
    clientBillId: string;
    billId: string;
    lines: readonly IPricedBillLine[];
    billDiscountPaise: number;
    approvalIds?: readonly string[];
    overCreditRequirement?: IGatedRequirement | null;
  },
): { creditApprovalId: string | null; lineApprovalIds: Map<number, string> } {
  const {
    actor,
    clientBillId,
    billId,
    lines,
    billDiscountPaise,
    approvalIds = [],
    overCreditRequirement = null,
  } = options;
  const belowCost = collectBelowCostRequirements(tx, ctx, actor.userId, lines);
  const grossTotalPaise = lines.reduce(
    (sum, line) => sum + line.amountPaise + line.lineDiscountPaise,
    0,
  );
  const lineDiscounts = lines.reduce((sum, line) => sum + line.lineDiscountPaise, 0);
  const overDiscount = collectDiscountRequirement(tx, ctx, actor.userId, {
    clientBillId,
    grossTotalPaise,
    totalDiscountPaise: lineDiscounts + billDiscountPaise,
  });
  const required: IIndexedGatedRequirement[] = [...belowCost];
  if (overDiscount) required.push(overDiscount);
  if (overCreditRequirement) {
    const grant = getPermissionGrant(tx, ctx, actor.userId, "credit.over_limit");
    const mode = (grant?.mode ?? "deny") as PermissionMode;
    if (mode === "deny") {
      throw new CoreError(
        "PERMISSION_DENIED",
        "Over-limit or overdue credit sales are not allowed for your role.",
      );
    }
    if (mode === "request") required.push(overCreditRequirement);
  }
  if (required.length === 0) {
    return { creditApprovalId: null, lineApprovalIds: new Map() };
  }

  const repo = new ApprovalRepository(tx, ctx);
  const supplied = approvalIds
    .map((id) => ({ id, record: repo.get(id) }))
    .filter((entry) => entry.id.length > 0);

  const missing: IGatedRequirement[] = [];
  const toConsume: Array<{ approvalId: string; requirement: IIndexedGatedRequirement }> = [];
  const claimedIds = new Set<string>();

  for (const requirement of required) {
    if (requirement.explicitApprovalId) {
      toConsume.push({ approvalId: requirement.explicitApprovalId, requirement });
      claimedIds.add(requirement.explicitApprovalId);
    } else {
      const exactMatch = supplied.find(
        (entry) =>
          !claimedIds.has(entry.id) &&
          entry.record !== undefined &&
          entry.record.kind === requirement.kind &&
          entry.record.subjectType === requirement.subjectType &&
          entry.record.subjectId === requirement.subjectId,
      );
      const kindMatch =
        exactMatch ??
        supplied.find(
          (entry) =>
            !claimedIds.has(entry.id) &&
            (entry.record === undefined || entry.record.kind === requirement.kind),
        );
      if (!kindMatch) {
        missing.push(requirement);
      } else {
        toConsume.push({ approvalId: kindMatch.id, requirement });
        claimedIds.add(kindMatch.id);
      }
    }
  }

  if (missing.length > 0) {
    throw new CoreError("APPROVAL_REQUIRED", "Approval required.", {
      ...missing[0],
      required: missing,
    });
  }

  let creditApprovalId: string | null = null;
  const lineApprovalIds = new Map<number, string>();
  for (const item of toConsume) {
    actor.approvals.consume(tx, item.approvalId, {
      kind: item.requirement.kind,
      subjectType: item.requirement.subjectType,
      subjectId: item.requirement.subjectId,
      subjectFingerprint: item.requirement.subjectFingerprint,
      amountPaise: item.requirement.amountPaise,
      actingUserId: actor.userId,
      consumedByType: "bill",
      consumedById: billId,
    });
    if (item.requirement.kind === "over_credit") {
      creditApprovalId = item.approvalId;
    }
    if (item.requirement.kind === "below_cost" && item.requirement.lineIndex !== undefined) {
      lineApprovalIds.set(item.requirement.lineIndex, item.approvalId);
    }
  }
  return { creditApprovalId, lineApprovalIds };
}

export function enforceCancelApproval(
  tx: Handle,
  ctx: ICtx,
  options: { actor: IControlActor; billId: string; billNumber: string; approvalId?: string },
): void {
  const { actor, billId, billNumber, approvalId } = options;
  const grant = getPermissionGrant(tx, ctx, actor.userId, "bill.cancel");
  const mode = (grant?.mode ?? "deny") as PermissionMode;
  if (mode === "deny") {
    throw new CoreError("PERMISSION_DENIED", "Cancelling bills is not allowed for your role.");
  }
  if (mode === "request") {
    if (!approvalId) {
      throw new CoreError("APPROVAL_REQUIRED", "Approval required to cancel this bill.", {
        kind: "cancel",
        subjectType: "bill",
        subjectId: billId,
        amountPaise: null,
        detail: { billNo: billNumber },
      });
    }
    actor.approvals.consume(tx, approvalId, {
      kind: "cancel",
      subjectType: "bill",
      subjectId: billId,
      amountPaise: null,
      actingUserId: actor.userId,
      consumedByType: "bill",
      consumedById: billId,
    });
  }
}

export function enforceStockAdjustApproval(
  tx: Handle,
  ctx: ICtx,
  options: {
    actor: IControlActor;
    itemId: string;
    itemName: string;
    deltaMilli: number;
    movementId: string;
    approvalId?: string;
  },
): void {
  const { actor, itemId, itemName, deltaMilli, movementId, approvalId } = options;
  const grant = getPermissionGrant(tx, ctx, actor.userId, "stock.adjust");
  if (!grant) {
    throw new CoreError("PERMISSION_DENIED", "Stock adjustments are not allowed for your role.");
  }
  const variant = tx
    .select({ purchasePricePaise: itemVariant.purchasePricePaise })
    .from(itemVariant)
    .where(and(eq(itemVariant.id, itemId), eq(itemVariant.shopId, ctx.shopId)))
    .get();
  const costPaise = variant?.purchasePricePaise ?? null;
  const valuePaise =
    costPaise !== null && costPaise >= 0
      ? Math.round((Math.abs(deltaMilli) * costPaise) / 1000)
      : undefined;
  const mode = permissionMode(
    new Map([
      [
        "stock.adjust",
        { mode: grant.mode as PermissionMode, thresholdPaise: grant.thresholdPaise },
      ],
    ]),
    "stock.adjust",
    valuePaise,
  );
  if (mode === "deny") {
    throw new CoreError("PERMISSION_DENIED", "Stock adjustments are not allowed for your role.");
  }
  if (mode === "request") {
    if (!approvalId) {
      throw new CoreError("APPROVAL_REQUIRED", "Approval required for stock adjustment.", {
        kind: "stock_adjust_over_threshold",
        subjectType: "item",
        subjectId: itemId,
        amountPaise: valuePaise ?? null,
        detail: { item: itemName, deltaMilli, valuePaise: valuePaise ?? null },
      });
    }
    actor.approvals.consume(tx, approvalId, {
      kind: "stock_adjust_over_threshold",
      subjectType: "item",
      subjectId: itemId,
      amountPaise: valuePaise ?? null,
      actingUserId: actor.userId,
      consumedByType: "stock_movement",
      consumedById: movementId,
    });
  }
}
