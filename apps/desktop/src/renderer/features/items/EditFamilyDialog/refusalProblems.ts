import { ApiError, messageOf } from "../../../shared/api/api";
import { uiText } from "../../../shared/text/strings";
import type { IRowProblem } from "./types";

const TEXT = uiText.editFamily;

const rowOf = (details: unknown): { rowKey: string; field: string } | null => {
  const { rowKey, field } = (details ?? {}) as { rowKey?: unknown; field?: unknown };
  const isRow = typeof rowKey === "string" && typeof field === "string";
  return isRow ? { rowKey, field } : null;
};

const refusalMessageOf = (code: string): string | undefined =>
  (TEXT.refusals as Partial<Record<string, string>>)[code];

/**
 * A refused families.saveEdit as the form shows it (FR-017): a refusal carrying `{ rowKey, field }`
 * marks that row and shows the footer fix prompt; form-level refusals without a row (such as
 * `DUPLICATE_NAME` or `NOT_FOUND`) go to the form's `errorText`, with `INVALID_FIELD` mapped to
 * shopkeeper copy so raw Zod text never leaks.
 */
export function refusalProblems(caughtError: unknown): {
  problems: IRowProblem[];
  errorText: string;
} {
  if (caughtError instanceof ApiError === false) {
    return { problems: [], errorText: messageOf(caughtError) };
  }
  const row = rowOf(caughtError.details);
  if (row === null) {
    const errorText =
      caughtError.code === "INVALID_FIELD" ? TEXT.refusals.INVALID_FIELD : messageOf(caughtError);
    return { problems: [], errorText };
  }
  const message = refusalMessageOf(caughtError.code) ?? messageOf(caughtError);
  return { problems: [{ ...row, code: caughtError.code, message }], errorText: TEXT.fixRows };
}
