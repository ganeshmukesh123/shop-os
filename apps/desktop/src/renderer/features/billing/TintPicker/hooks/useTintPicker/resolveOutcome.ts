import type { TintResolveInput } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../../../shared/api/api";
import type { IResolveOutcome } from "./types";

export const NO_OUTCOME: IResolveOutcome = { resolved: null, problem: null };

/** Ask main for the mix and price; a failure becomes the problem to show, never a thrown error. */
export async function resolveOutcome(input: TintResolveInput): Promise<IResolveOutcome> {
  try {
    return { resolved: await call("tint.resolve", input), problem: null };
  } catch (caughtError) {
    const isNoFormula = caughtError instanceof ApiError && caughtError.code === "NO_FORMULA";
    return { resolved: null, problem: { isNoFormula, message: messageOf(caughtError) } };
  }
}
