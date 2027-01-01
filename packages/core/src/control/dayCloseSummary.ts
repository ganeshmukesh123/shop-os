import { cashVariance, expectedCash } from "./expectedCash";

type Documents = readonly { id: string; amountPaise: number }[];
interface IDayCloseInput {
  salesByMode: Readonly<Record<string, Documents>>;
  pendingUpi?: Documents;
  creditGiven?: Documents;
  collections?: Documents;
  returns?: Documents;
  cancels: Documents;
  approvals: readonly string[];
  cash?: { entries: Documents; countedPaise: number; countId: string };
}

function total(documents?: Documents) {
  if (!documents) return null;
  return {
    amountPaise: expectedCash(documents),
    documentIds: [...new Set(documents.map((document) => document.id))],
  };
}

function reconcile(cash: IDayCloseInput["cash"]) {
  if (!cash) return null;
  const expectedPaise = expectedCash(cash.entries);
  return {
    expectedPaise,
    countedPaise: cash.countedPaise,
    variancePaise: cashVariance(expectedPaise, cash.countedPaise),
    documentIds: [...cash.entries.map((entry) => entry.id), cash.countId],
  };
}

// The caller supplies one business day's posted amounts. Null denotes a feature not in use.
export function buildDayCloseSummary(input: IDayCloseInput) {
  const salesByMode = Object.fromEntries(
    Object.entries(input.salesByMode).map(([mode, sales]) => [mode, total(sales)]),
  );
  return {
    salesByMode,
    pendingUpi: total(input.pendingUpi),
    creditGiven: total(input.creditGiven),
    collections: total(input.collections),
    returns: total(input.returns),
    cancels: total(input.cancels),
    approvals: { count: input.approvals.length, documentIds: [...input.approvals] },
    cash: reconcile(input.cash),
  };
}
