import { formatRupees, type Paise } from "@shopos/core";
import { uiText } from "../../shared/text/strings";

/** Always shows balances with words ("owes ₹5,000.00" or "advance ₹2,000.00") per constitution IX. */
export function formatBalanceWords(balancePaise: Paise): string {
  if (balancePaise > 0) {
    return `${uiText.khata.balanceOwes} ${formatRupees(balancePaise)}`;
  }
  if (balancePaise < 0) {
    return `${uiText.khata.balanceAdvance} ${formatRupees(Math.abs(balancePaise))}`;
  }
  return uiText.khata.balanceSettled;
}
