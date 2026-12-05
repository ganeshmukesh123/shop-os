import type { ITintResolved, ITintShade } from "@shopos/core";

/** The shade and the can chosen on the desk; the shade object itself, not only its id. */
export interface ITintChoice {
  shade: ITintShade | null;
  packId: string;
}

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
