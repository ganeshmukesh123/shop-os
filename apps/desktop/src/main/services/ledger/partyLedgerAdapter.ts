import type { IPartyCreditCheckResult, Paise } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { IStoredLedgerEntry } from "../../repositories/LedgerRepository";
import type { LedgerService } from "./LedgerService";

export interface IPartyLedgerPort {
  postBillCredit(
    tx: Handle,
    input: {
      partyId: string;
      billId: string;
      amountPaise: Paise;
      businessDate: string;
      userId?: string | null;
      approvalId?: string | null;
      occurredAt?: number;
    },
  ): { entry: IStoredLedgerEntry; balancePaise: Paise };

  reverseBillCredit(
    tx: Handle,
    input: {
      billId: string;
      businessDate: string;
      note?: string | null;
      userId?: string | null;
      occurredAt?: number;
    },
  ): { reversalEntry: IStoredLedgerEntry | null };

  postCreditNote(
    tx: Handle,
    input: {
      partyId: string;
      docId: string;
      amountPaise: Paise;
      businessDate: string;
      note?: string | null;
      userId?: string | null;
      occurredAt?: number;
    },
  ): { entry: IStoredLedgerEntry; balancePaise: Paise };

  checkCredit(
    tx: Handle,
    input: { partyId: string; newCreditPaise: Paise; todayBusinessDate: string },
  ): IPartyCreditCheckResult;
}

export function createPartyLedgerPort(ledger: LedgerService): IPartyLedgerPort {
  return {
    postBillCredit(tx, input) {
      const posted = ledger.postInTx(tx, {
        partyId: input.partyId,
        entryType: "bill_credit",
        amountPaise: input.amountPaise,
        docType: "bill",
        docId: input.billId,
        businessDate: input.businessDate,
        approvalId: input.approvalId ?? null,
        userId: input.userId ?? null,
        occurredAt: input.occurredAt,
      });
      ledger.applyAdvanceToDebtInTx(tx, input.partyId, posted.entry, input.occurredAt);
      return posted;
    },
    reverseBillCredit(tx, input) {
      const reversed = ledger.reverseBillCreditInTx(tx, input);
      return { reversalEntry: reversed.reversalEntry };
    },
    postCreditNote(tx, input) {
      return ledger.postInTx(tx, {
        partyId: input.partyId,
        entryType: "credit_note",
        amountPaise: -Math.abs(input.amountPaise),
        docType: "sales_return",
        docId: input.docId,
        businessDate: input.businessDate,
        note: input.note ?? null,
        userId: input.userId ?? null,
        occurredAt: input.occurredAt,
      });
    },
    checkCredit(tx, input) {
      return ledger.checkCreditInTx(tx, input);
    },
  };
}
