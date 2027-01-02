import { formatRupees, parseRupees } from "@shopos/core";

/** Formats integer basis points (e.g. 1000 -> "10", 250 -> "2.5") for a text input. */
export function formatBpInput(basisPoints: number | null): string {
  if (basisPoints === null) return "";
  const whole = Math.floor(basisPoints / 100);
  const frac = basisPoints % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

/** Formats integer paise (e.g. 5000 -> "50", 5050 -> "50.50") for a text input. */
export function formatPaiseInput(paise: number | null): string {
  if (paise === null) return "";
  const whole = Math.floor(paise / 100);
  const frac = paise % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

/** Parses a percentage input ("0" to "100", up to 2 decimals) to integer basis points, or null if blank. */
export function parsePercentToBp(rawText: string): number | null {
  const trimmed = rawText.trim();
  if (trimmed === "") return null;
  const parsed = parseRupees(trimmed);
  if (parsed === null || parsed < 0 || parsed > 10000) {
    throw new Error("Percent must be between 0 and 100.");
  }
  return parsed;
}

/** Parses a rupee input (>= 0, up to 2 decimals) to integer paise, or null if blank. */
export function parseRupeesToPaise(rawText: string): number | null {
  const trimmed = rawText.trim();
  if (trimmed === "") return null;
  const parsed = parseRupees(trimmed);
  if (parsed === null || parsed < 0) {
    throw new Error("Enter a valid non-negative rupee amount.");
  }
  return parsed;
}

/** Readable summary of nullable percent/rupee overrides. */
export function formatDiscountSummary(
  basisPoints: number | null,
  paise: number | null,
  fallbackText: string,
): string {
  const parts: string[] = [];
  if (basisPoints !== null) parts.push(`${formatBpInput(basisPoints)}%`);
  if (paise !== null) parts.push(formatRupees(paise));
  return parts.length > 0 ? parts.join(" / ") : fallbackText;
}
