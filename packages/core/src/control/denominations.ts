import { CoreError } from "../errors";
import { expectedCash } from "./expectedCash";

export function countTotal(
  denominations: Readonly<Record<string, number>>,
  declaredPaise?: number,
): number {
  const amounts = Object.entries(denominations).map(([key, count]) => {
    const valuePaise = Number(key);
    if (
      !/^[1-9][0-9]*$/.test(key) ||
      !Number.isSafeInteger(valuePaise) ||
      !Number.isSafeInteger(count) ||
      count < 0
    ) {
      throw new CoreError("INVALID_AMOUNT", "Invalid denomination or note count.");
    }
    return { amountPaise: valuePaise * count };
  });
  const totalPaise = expectedCash(amounts);
  if (declaredPaise !== undefined && declaredPaise !== totalPaise) {
    throw new CoreError("COUNT_MISMATCH", "Cash count differs from the declared total.");
  }
  return totalPaise;
}
