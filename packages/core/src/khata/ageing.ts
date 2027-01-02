import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export type AgeingBucketKey = "d0to30" | "d31to60" | "d61to90" | "over90";

export type AgeingCuts = readonly [number, number, number];

export const DEFAULT_AGEING_BUCKETS: AgeingCuts = [30, 60, 90];

export interface IAgeingOpenItem {
  id: string;
  businessDate: string;
  openPaise: Paise;
  billNo?: string;
}

export interface IAgedItem extends IAgeingOpenItem {
  ageDays: number;
  bucket: AgeingBucketKey;
}

export interface IAgeingBuckets {
  d0to30: Paise;
  d31to60: Paise;
  d61to90: Paise;
  over90: Paise;
}

export interface IAgeingResult {
  buckets: IAgeingBuckets;
  totalOpenPaise: Paise;
  items: IAgedItem[];
}

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseUtcDayMs(businessDate: string): number {
  const match = ISO_DATE_RE.exec(businessDate);
  if (!match) {
    throw new CoreError("INVALID_FIELD", `Invalid business date: ${businessDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

export function daysBetweenBusinessDates(fromDate: string, toDate: string): number {
  const diffMs = parseUtcDayMs(toDate) - parseUtcDayMs(fromDate);
  return Math.max(0, Math.floor(diffMs / MS_PER_DAY));
}

function classifyAge(ageDays: number, cuts: AgeingCuts): AgeingBucketKey {
  if (ageDays <= cuts[0]) return "d0to30";
  if (ageDays <= cuts[1]) return "d31to60";
  if (ageDays <= cuts[2]) return "d61to90";
  return "over90";
}

export function ageOpenItems(
  openItems: readonly IAgeingOpenItem[],
  todayBusinessDate: string,
  bucketCutsDays: AgeingCuts = DEFAULT_AGEING_BUCKETS,
): IAgeingResult {
  if (
    bucketCutsDays[0] < 0 ||
    bucketCutsDays[1] <= bucketCutsDays[0] ||
    bucketCutsDays[2] <= bucketCutsDays[1]
  ) {
    throw new CoreError("INVALID_FIELD", "Ageing bucket cut points must strictly increase");
  }

  const buckets: IAgeingBuckets = { d0to30: 0, d31to60: 0, d61to90: 0, over90: 0 };
  const items: IAgedItem[] = [];
  let totalOpenPaise = 0;

  for (const item of openItems) {
    const magnitude = Math.abs(assertPaise(item.openPaise, "open amount"));
    if (magnitude > 0) {
      const ageDays = daysBetweenBusinessDates(item.businessDate, todayBusinessDate);
      const bucket = classifyAge(ageDays, bucketCutsDays);
      buckets[bucket] = assertPaise(buckets[bucket] + magnitude);
      totalOpenPaise = assertPaise(totalOpenPaise + magnitude);
      items.push({ ...item, ageDays, bucket });
    }
  }

  return { buckets, totalOpenPaise, items };
}
