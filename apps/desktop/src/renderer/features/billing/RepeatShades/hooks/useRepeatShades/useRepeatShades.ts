import { useEffect, useState } from "react";
import type { ITintRepeat, IItem } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import type { ITintedPick } from "../../../NewBillScreen/hooks/useBillForm/types";
import { variantAsItem } from "../../../TintPicker/tintPick";
import { MIN_CUSTOMER_LENGTH } from "../../constants";
import { pickOfRepeat } from "../../repeatPick";

/** Today's tinted price for the can and shade; throws when it cannot be found (no base-price guess). */
async function priceOf(repeat: ITintRepeat): Promise<number> {
  const input = {
    productFamilyId: repeat.baseVariant.familyId,
    shadeId: repeat.shade.id,
    packVariantId: repeat.baseVariant.id,
  };
  return (await call("tint.resolve", input)).unitPricePaise;
}

/** The customer's shades as the name is typed (spec 002 T065); a tap adds one at today's price. */
export function useRepeatShades(
  customerName: string,
  onAdd: (item: IItem, pick: ITintedPick) => void,
) {
  const [repeats, setRepeats] = useState<ITintRepeat[]>([]);
  const [error, setError] = useState<string | null>(null);
  const name = customerName.trim();

  // Ask main for the customer's shades whenever the typed name changes; drop a stale answer
  useEffect(() => {
    let isCurrent = true;
    setError(null);
    if (name.length < MIN_CUSTOMER_LENGTH) {
      setRepeats([]);
      return undefined;
    }
    call("tint.repeat.list", { customerName: name })
      .then((found) => isCurrent && setRepeats(found.shades))
      .catch((caughtError: unknown) => isCurrent && setError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [name]);

  // A can whose tinted price cannot be found is not added at all: ₹1,450 base is not ₹1,510 tinted
  const add = async (repeat: ITintRepeat) => {
    try {
      const ratePaise = await priceOf(repeat);
      setError(null);
      onAdd(variantAsItem(repeat.baseVariant), pickOfRepeat(repeat, ratePaise));
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };
  return { repeats, error, add };
}
