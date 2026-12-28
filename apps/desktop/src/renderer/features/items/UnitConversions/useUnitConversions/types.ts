import type { IUnitConversion } from "@shopos/core";

/** One alternate unit as typed: how much of the base unit one of it holds ("90" metre a roll). */
export interface IConversionRow {
  key: string;
  uomCode: string;
  holdsText: string;
}

/** The boxes of one row a save refused. */
export interface IConversionRowIssues {
  isUnitInvalid?: true;
  isHoldsInvalid?: true;
}

export interface IUseUnitConversionsOptions {
  variantId: string;
  conversions: readonly IUnitConversion[];
}
