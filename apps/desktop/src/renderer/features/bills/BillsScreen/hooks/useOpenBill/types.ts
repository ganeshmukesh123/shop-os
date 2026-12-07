import type { IBill, IBillLine } from "@shopos/core";

export interface IUseOpenBillResult {
  /** The bill and its lines, or null while loading or when it could not be read. */
  opened: { bill: IBill; lines: IBillLine[] } | null;
  error: string | null;
}
