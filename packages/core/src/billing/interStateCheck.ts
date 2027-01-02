import { CoreError } from "../errors";

export type GstRegistrationType = "composition" | "regular" | "unregistered";

/**
 * Inter-state check shared with feature 008 (spec 003 D14, T012).
 * A shop under GST composition cannot make inter-state taxable supplies.
 */
export function checkInterStateSale(input: {
  registrationType: GstRegistrationType;
  homeStateCode: string;
  placeOfSupplyStateCode: string;
}): { isInterState: boolean } {
  const home = input.homeStateCode.trim();
  const pos = input.placeOfSupplyStateCode.trim();
  const isInterState = Boolean(home && pos && home !== pos);
  if (input.registrationType === "composition" && isInterState) {
    throw new CoreError(
      "INTER_STATE_UNDER_COMPOSITION",
      "Inter-state sales are not allowed under GST composition scheme.",
    );
  }
  return { isInterState };
}
