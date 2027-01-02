import { assertPaise, type Paise } from "../money";

export interface IStatementInputEntry {
  id: string;
  businessDate: string;
  occurredAt?: number;
  amountPaise: Paise;
  entryType: string;
  docType?: string | null;
  docId?: string | null;
  note?: string | null;
}

export interface IStatementRow<TEntry extends IStatementInputEntry = IStatementInputEntry> {
  entry: TEntry;
  runningBalancePaise: Paise;
}

export interface IStatementResult<TEntry extends IStatementInputEntry = IStatementInputEntry> {
  fromDate: string;
  toDate: string;
  openingPaise: Paise;
  entries: IStatementRow<TEntry>[];
  closingPaise: Paise;
}

function compareEntries<TEntry extends IStatementInputEntry>(
  first: TEntry,
  second: TEntry,
): number {
  const dateOrder = first.businessDate.localeCompare(second.businessDate);
  if (dateOrder !== 0) return dateOrder;
  const timeOrder = (first.occurredAt ?? 0) - (second.occurredAt ?? 0);
  if (timeOrder !== 0) return timeOrder;
  return first.id.localeCompare(second.id);
}

export function buildStatement<TEntry extends IStatementInputEntry>(input: {
  entries: readonly TEntry[];
  fromDate: string;
  toDate: string;
}): IStatementResult<TEntry> {
  const { entries, fromDate, toDate } = input;
  let openingPaise = 0;
  const periodEntries: TEntry[] = [];

  for (const entry of entries) {
    assertPaise(entry.amountPaise, "statement entry amount");
    if (entry.businessDate < fromDate) {
      openingPaise = assertPaise(openingPaise + entry.amountPaise);
    } else if (entry.businessDate <= toDate) {
      periodEntries.push(entry);
    }
  }

  periodEntries.sort(compareEntries);

  let running = openingPaise;
  const rows: IStatementRow<TEntry>[] = periodEntries.map((entry) => {
    running = assertPaise(running + entry.amountPaise);
    return { entry, runningBalancePaise: running };
  });

  return {
    fromDate,
    toDate,
    openingPaise,
    entries: rows,
    closingPaise: running,
  };
}
