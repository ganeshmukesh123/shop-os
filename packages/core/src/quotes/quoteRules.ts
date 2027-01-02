import { CoreError } from "../errors";

export type ExpiredQuotePricingChoice = "keep" | "refresh";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** Open quantity remaining on a quotation line = max(0, quoted - converted). */
export function quoteOpenQtyMilli(quotedQtyMilli: number, convertedQtyMilli: number): number {
  if (!Number.isSafeInteger(quotedQtyMilli) || quotedQtyMilli < 0) {
    throw new CoreError("INVALID_QUANTITY", "Quoted quantity must be non-negative.");
  }
  if (!Number.isSafeInteger(convertedQtyMilli) || convertedQtyMilli < 0) {
    throw new CoreError("INVALID_QUANTITY", "Converted quantity must be non-negative.");
  }
  return Math.max(0, quotedQtyMilli - convertedQtyMilli);
}

/** Computes `valid_until` YYYY-MM-DD by adding `validDays` (default 7) to an issue business date. */
export function quoteValidUntil(issueBusinessDate: string, validDays = 7): string {
  const match = ISO_DATE_RE.exec(issueBusinessDate);
  if (!match) {
    throw new CoreError("INVALID_FIELD", `Invalid issue date: ${issueBusinessDate}`);
  }
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 90) {
    throw new CoreError("INVALID_FIELD", "Quote validity days must be between 1 and 90.");
  }
  const utcMs =
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) + validDays * MS_PER_DAY;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function isQuoteExpired(validUntil: string, todayBusinessDate: string): boolean {
  return todayBusinessDate > validUntil;
}

/** Checks quote line availability and expired pricing choice before conversion (spec 003 D10, T011). */
export function checkQuoteConversion(input: {
  quotedQtyMilli: number;
  convertedQtyMilli: number;
  requestedQtyMilli: number;
  validUntil: string;
  todayBusinessDate: string;
  pricingChoice?: ExpiredQuotePricingChoice | null;
}): { openQtyMilli: number; isExpired: boolean; pricing: ExpiredQuotePricingChoice } {
  const openQtyMilli = quoteOpenQtyMilli(input.quotedQtyMilli, input.convertedQtyMilli);
  if (!Number.isSafeInteger(input.requestedQtyMilli) || input.requestedQtyMilli <= 0) {
    throw new CoreError("INVALID_QUANTITY", "Requested conversion quantity must be positive.");
  }
  if (input.requestedQtyMilli > openQtyMilli) {
    throw new CoreError("QUOTE_LINE_OVERDRAWN", "Requested quantity exceeds open quote quantity.");
  }
  const expired = isQuoteExpired(input.validUntil, input.todayBusinessDate);
  if (expired && !input.pricingChoice) {
    throw new CoreError(
      "PRICING_CHOICE_REQUIRED",
      "Quotation has expired; choose whether to keep quoted prices or refresh to today's prices.",
    );
  }
  return {
    openQtyMilli,
    isExpired: expired,
    pricing: input.pricingChoice ?? "keep",
  };
}
