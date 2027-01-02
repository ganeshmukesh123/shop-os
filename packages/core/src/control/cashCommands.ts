export type CashSessionStatus = "open" | "counting" | "closed";

export type CashEntryKind =
  | "opening_float"
  | "cash_sale"
  | "cash_sale_reverse"
  | "cash_receipt"
  | "cash_refund"
  | "cash_expense"
  | "cash_drop"
  | "cash_in_other";

export interface ICashSession {
  id: string;
  counterCode: string;
  businessDate: string;
  sessionNo: number;
  status: CashSessionStatus;
  openingFloatPaise: number;
  openedBy: string;
  openedAt: number;
  expectedPaise: number | null;
  countedPaise: number | null;
  variancePaise: number | null;
  varianceReason: string | null;
  closedBy: string | null;
  closedAt: number | null;
}

export interface ICashEntry {
  id: string;
  sessionId: string;
  kind: CashEntryKind;
  amountPaise: number;
  docType: string | null;
  docId: string | null;
  note: string | null;
  userId: string;
  occurredAt: number;
}

export interface IOwnerExceptionSummary {
  id: string;
  kind: string;
  detail: string | null;
  createdAt: number;
}

export interface IDayCloseBucket {
  amountPaise: number;
  documentIds: string[];
}

export interface IDayCloseCashSummary {
  expectedPaise: number;
  countedPaise: number;
  variancePaise: number;
  documentIds: string[];
}

export interface IDayCloseSummaryResult {
  businessDate: string;
  counterCode: string;
  salesByMode: Record<string, IDayCloseBucket | null>;
  pendingUpi: IDayCloseBucket | null;
  creditGiven: IDayCloseBucket | null;
  collections: IDayCloseBucket | null;
  returns: IDayCloseBucket | null;
  cancels: IDayCloseBucket | null;
  approvals: { count: number; documentIds: string[] };
  cash: IDayCloseCashSummary | null;
  documentIds: string[];
  openExceptions: IOwnerExceptionSummary[];
}

export interface ICashCommands {
  "cash.open": [{ openingFloatPaise: number }, { session: ICashSession }];
  "cash.current": [
    Record<string, never>,
    {
      session: ICashSession;
      expectedPaise: number;
      entries: ICashEntry[];
      denominationsPaise: number[];
    },
  ];
  "cash.out": [
    { kind: "expense" | "drop"; amountPaise: number; note: string },
    { entry: ICashEntry },
  ];
  "cash.in": [{ amountPaise: number; note: string }, { entry: ICashEntry }];
  "cash.startCount": [Record<string, never>, { session: ICashSession }];
  "cash.cancelCount": [Record<string, never>, { session: ICashSession }];
  "cash.close": [
    {
      denominations: Record<string, number>;
      declaredPaise?: number;
      varianceReason?: string;
    },
    { session: ICashSession; variancePaise: number; alerted: boolean },
  ];
  "dayClose.summary": [{ businessDate?: string; counterCode?: string }, IDayCloseSummaryResult];
}

export const CASH_NAMES = [
  "cash.open",
  "cash.current",
  "cash.out",
  "cash.in",
  "cash.startCount",
  "cash.cancelCount",
  "cash.close",
  "dayClose.summary",
] as const satisfies readonly (keyof ICashCommands)[];
