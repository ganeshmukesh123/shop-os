import type { IAgeingBuckets, IAgedItem } from "./ageing";
import type { ILedgerAllocationRecord } from "./allocateOldestFirst";
import type { ILedgerEntryView } from "./partyCommands";
import type { Paise } from "../money";
import type { PrintTarget } from "../types";

export type PaymentReceiptMode = "cash" | "upi" | "cheque" | "bank_transfer";

export interface IChequeDetails {
  number: string;
  bank: string;
  date: string;
}

export interface IPaymentRecord {
  id: string;
  clientPaymentId: string;
  direction: "in" | "out";
  partyId: string;
  partyName: string;
  mode: PaymentReceiptMode;
  amountPaise: Paise;
  reference: string | null;
  chequeNo: string | null;
  chequeBank: string | null;
  chequeDate: string | null;
  receiptNo: string;
  businessDate: string;
  receivedAt: number;
  isReversed: boolean;
}

export interface IReceivePaymentInput {
  clientPaymentId: string;
  partyId: string;
  mode: PaymentReceiptMode;
  amountPaise: Paise;
  reference?: string | null;
  cheque?: IChequeDetails | null;
  allocateTo?: string[];
}

export interface IAgeingPartyRow {
  partyId: string;
  partyName: string;
  buckets: IAgeingBuckets;
  totalOpenPaise: Paise;
  bills: IAgedItem[];
}

export interface ILedgerAgeingResult {
  rows: IAgeingPartyRow[];
  totals: IAgeingBuckets & { totalOpenPaise: Paise };
}

export interface IPaymentCommands {
  "ledger.ageing": [{ partyId?: string }, ILedgerAgeingResult];
  "payments.receive": [
    IReceivePaymentInput,
    {
      payment: IPaymentRecord;
      entry: ILedgerEntryView;
      allocations: ILedgerAllocationRecord[];
      advancePaise: Paise;
    },
  ];
  "payments.reverse": [
    { paymentId: string; note: string },
    { entry: ILedgerEntryView; allocations: ILedgerAllocationRecord[] },
  ];
  "payments.list": [
    { partyId?: string; from?: string; to?: string },
    { payments: IPaymentRecord[] },
  ];
  "payments.printReceipt": [{ id: string; target?: PrintTarget }, { printed: boolean }];
  "payments.shareReceipt": [{ id: string }, { pdfPath: string; whatsappUrl: string }];
}

export const PAYMENT_COMMAND_NAMES = [
  "ledger.ageing",
  "payments.receive",
  "payments.reverse",
  "payments.list",
  "payments.printReceipt",
  "payments.shareReceipt",
] as const satisfies readonly (keyof IPaymentCommands)[];
