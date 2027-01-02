import type { RoleCode } from "./permissions";
export type ApprovalKind =
  | "below_cost"
  | "over_discount"
  | "over_credit"
  | "cancel"
  | "return_without_bill"
  | "tinted_return"
  | "stock_adjust_over_threshold"
  | "edit_after_save";
export const MANAGER_DELEGABLE_KINDS = [
  "cancel",
  "stock_adjust_over_threshold",
] as const satisfies readonly ApprovalKind[];
export type ApprovalStatus = "requested" | "approved" | "rejected" | "expired" | "consumed";
interface IApproval {
  status: ApprovalStatus;
  requestedAt: number;
  requesterId: string;
  kind: ApprovalKind;
}

// State eligibility only. The write transaction must also match subject and value.
export function canTransition(
  request: IApproval,
  to: ApprovalStatus,
  now: number,
  actor: { id: string; role: RoleCode; delegated?: readonly ApprovalKind[] },
): boolean {
  if (request.status !== "requested" && request.status !== "approved") return false;
  const elapsed = now - request.requestedAt;
  if (!Number.isSafeInteger(elapsed) || elapsed < 0) return false;
  if (elapsed >= 120_000) return to === "expired";
  if (request.status === "approved") return to === "consumed" && actor.id === request.requesterId;
  if (to !== "approved" && to !== "rejected") return false;
  return mayDecide(request, actor);
}
function mayDecide(
  request: IApproval,
  actor: { id: string; role: RoleCode; delegated?: readonly ApprovalKind[] },
) {
  return (
    actor.id !== request.requesterId &&
    (actor.role === "owner" ||
      (actor.role === "manager" &&
        MANAGER_DELEGABLE_KINDS.some((kind) => kind === request.kind) &&
        actor.delegated?.includes(request.kind) === true))
  );
}
