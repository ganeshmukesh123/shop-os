import type { ITintResolved } from "@shopos/core";

/** Why the desk shows no mix: no formula for this can, or another error. */
export interface ITintProblem {
  isNoFormula: boolean;
  message: string;
}

/** tint.resolve's answer for the chosen shade and can: the mix, or the problem. */
export interface IResolveOutcome {
  resolved: ITintResolved | null;
  problem: ITintProblem | null;
}
