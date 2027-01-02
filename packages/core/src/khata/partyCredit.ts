import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export type PartyCreditStatus = "ok" | "warn_near_limit" | "over_limit" | "overdue";

export interface IOverdueBillRef {
  billNo: string;
  ageDays: number;
  openPaise: Paise;
}

export interface ICheckPartyCreditInput {
  limitPaise: Paise | null;
  balancePaise: Paise;
  newCreditPaise: Paise;
  creditDays?: number | null;
  overdueBills?: readonly IOverdueBillRef[];
  warnAtBp?: number;
}

export interface IPartyCreditCheckResult {
  status: PartyCreditStatus;
  reason?: string;
  usedBp: number;
}

export function checkPartyCredit(input: ICheckPartyCreditInput): IPartyCreditCheckResult {
  const { limitPaise, balancePaise, newCreditPaise, creditDays = null, warnAtBp = 8000 } = input;
  assertPaise(balancePaise, "balance");
  assertPaise(newCreditPaise, "new credit");
  if (newCreditPaise < 0) {
    throw new CoreError("INVALID_AMOUNT", "New credit amount cannot be negative");
  }
  if (limitPaise === null || limitPaise <= 0) {
    throw new CoreError("CREDIT_NOT_ALLOWED", "Credit is not allowed for this party.");
  }
  assertPaise(limitPaise, "credit limit");

  const projectedPaise = assertPaise(balancePaise + newCreditPaise, "projected balance");
  const usedBp =
    projectedPaise <= 0
      ? 0
      : Number(
          (BigInt(projectedPaise) * 10000n * 2n + BigInt(limitPaise)) / (BigInt(limitPaise) * 2n),
        );

  const overdueCandidates = (input.overdueBills ?? []).filter(
    (bill) => bill.openPaise > 0 && (creditDays === null || bill.ageDays > creditDays),
  );
  if (overdueCandidates.length > 0) {
    const oldest = [...overdueCandidates].sort(
      (first, second) => second.ageDays - first.ageDays,
    )[0]!;
    return {
      status: "overdue",
      reason: `Overdue bill #${oldest.billNo}`,
      usedBp,
    };
  }

  if (projectedPaise > limitPaise) {
    return {
      status: "over_limit",
      reason: "Credit limit exceeded",
      usedBp,
    };
  }

  if (usedBp >= warnAtBp) {
    return {
      status: "warn_near_limit",
      reason: "Near credit limit",
      usedBp,
    };
  }

  return { status: "ok", usedBp };
}
