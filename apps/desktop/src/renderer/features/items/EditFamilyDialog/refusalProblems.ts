import { ApiError, messageOf } from "../../../shared/api/api";
import { uiText } from "../../../shared/text/strings";
import type { IRowProblem } from "./types";

const TEXT = uiText.editFamily;

const rowOf = (details: unknown): { rowKey: string; field: string } | null => {
  const { rowKey, field } = (details ?? {}) as { rowKey?: unknown; field?: unknown };
  const isRow = typeof rowKey === "string" && typeof field === "string";
  return isRow ? { rowKey, field } : null;
};

/**
 * A refused families.saveEdit as the form shows it (FR-017): a refusal about a row marks that row
 * and the footer says to fix it; any other refusal (a name in use) is the footer's message.
 */
export function refusalProblems(caughtError: unknown): {
  problems: IRowProblem[];
  errorText: string;
} {
  const row = caughtError instanceof ApiError ? rowOf(caughtError.details) : null;
  if (row === null) {
    return { problems: [], errorText: messageOf(caughtError) };
  }
  const { code } = caughtError as ApiError;
  const message = TEXT.refusals[code] ?? messageOf(caughtError);
  return { problems: [{ ...row, code, message }], errorText: TEXT.fixRows };
}
