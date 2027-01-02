import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export type SplitTenderMode = "cash" | "upi" | "card" | "credit";
export type SplitTenderStatus = "settled" | "pending_confirmation";

export interface ISplitTenderInput {
  mode: SplitTenderMode;
  amountPaise: Paise;
  tenderedPaise?: Paise | null;
  reference?: string | null;
  approvalId?: string | null;
}

export interface IAllocatedTender {
  mode: SplitTenderMode;
  amountPaise: Paise;
  status: SplitTenderStatus;
  reference: string | null;
  tenderedPaise: Paise | null;
  changeDuePaise: Paise;
  approvalId: string | null;
}

export interface IAllocateTendersResult {
  tenders: IAllocatedTender[];
  totalChangeDuePaise: Paise;
  totalCreditPaise: Paise;
  hasPendingUpi: boolean;
}

/**
 * Validates and normalizes split tenders against a bill's grand total (spec 003 D6).
 * - Sum of tender amounts must equal `billTotalPaise` (`TENDERS_DO_NOT_MATCH_TOTAL`).
 * - Cash `tenderedPaise` must be >= `amountPaise`; change due = tendered - amount.
 * - Credit tender requires `partyId` (`CREDIT_NEEDS_PARTY`).
 * - UPI tender without reference is `pending_confirmation`; with reference is `settled`.
 */
export function allocateTenders(input: {
  billTotalPaise: Paise;
  tenders: readonly ISplitTenderInput[];
  partyId?: string | null;
}): IAllocateTendersResult {
  const billTotalPaise = assertPaise(input.billTotalPaise, "bill total");
  if (input.tenders.length === 0) {
    throw new CoreError("TENDERS_DO_NOT_MATCH_TOTAL", "At least one payment tender is required.");
  }

  let sum = 0;
  let totalChangeDuePaise = 0;
  let totalCreditPaise = 0;
  let hasPendingUpi = false;
  const allocated: IAllocatedTender[] = [];

  for (const tender of input.tenders) {
    const amountPaise = assertPaise(tender.amountPaise, "tender amount");
    if (amountPaise < 0) {
      throw new CoreError("INVALID_AMOUNT", "Tender amount cannot be negative.");
    }
    sum = assertPaise(sum + amountPaise);

    if (tender.mode === "credit") {
      if (!input.partyId) {
        throw new CoreError("CREDIT_NEEDS_PARTY", "Select a party for a credit tender.");
      }
      totalCreditPaise = assertPaise(totalCreditPaise + amountPaise);
    }

    let tenderedPaise: Paise | null = null;
    let changeDuePaise: Paise = 0;
    if (
      tender.mode === "cash" &&
      tender.tenderedPaise !== undefined &&
      tender.tenderedPaise !== null
    ) {
      tenderedPaise = assertPaise(tender.tenderedPaise, "tendered cash");
      if (tenderedPaise < amountPaise) {
        throw new CoreError(
          "INVALID_AMOUNT",
          "Cash tendered cannot be less than the cash tender amount.",
        );
      }
      changeDuePaise = assertPaise(tenderedPaise - amountPaise);
      totalChangeDuePaise = assertPaise(totalChangeDuePaise + changeDuePaise);
    }

    const reference = tender.reference?.trim() || null;
    const status: SplitTenderStatus =
      tender.mode === "upi" && !reference ? "pending_confirmation" : "settled";
    if (status === "pending_confirmation") hasPendingUpi = true;

    allocated.push({
      mode: tender.mode,
      amountPaise,
      status,
      reference,
      tenderedPaise,
      changeDuePaise,
      approvalId: tender.approvalId ?? null,
    });
  }

  if (sum !== billTotalPaise) {
    throw new CoreError(
      "TENDERS_DO_NOT_MATCH_TOTAL",
      "Payment tenders must add up to the bill total.",
    );
  }

  return {
    tenders: allocated,
    totalChangeDuePaise,
    totalCreditPaise,
    hasPendingUpi,
  };
}
