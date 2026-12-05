import { useRef, useState } from "react";
import type { ITintShade } from "@shopos/core";
import { useShadeSearch } from "../../../../../shared/hooks/useShadeSearch";
import { useFamilyPacks } from "../useFamilyPacks";
import { NO_OUTCOME, resolveOutcome } from "./resolveOutcome";
import type { IResolveOutcome, ITintChoice } from "./types";

const NO_CHOICE: ITintChoice = { shade: null, packId: "" };

/**
 * The tinting desk's state (spec 002 T064): the product's cans, the shades matching what is
 * typed, and, once a shade and a can are chosen, tint.resolve's answer or "no formula".
 */
export function useTintPicker(familyId: string) {
  const search = useShadeSearch();
  const { packs, loadError } = useFamilyPacks(familyId);
  const [choice, setChoice] = useState<ITintChoice>(NO_CHOICE);
  const [outcome, setOutcome] = useState<IResolveOutcome>(NO_OUTCOME);
  // Numbers each choice, so a slow reply for Sky Blue never lands under Rose chosen after it
  const latestRequest = useRef(0);

  const choose = async (change: Partial<ITintChoice>) => {
    const next = { ...choice, ...change };
    latestRequest.current += 1;
    const requestNumber = latestRequest.current;
    setChoice(next);
    setOutcome(NO_OUTCOME);
    const isIncomplete = next.shade === null || next.packId === "";
    if (isIncomplete) {
      return;
    }
    const answer = await resolveOutcome({
      productFamilyId: familyId,
      shadeId: next.shade!.id,
      packVariantId: next.packId,
    });
    const isLatest = requestNumber === latestRequest.current;
    if (isLatest) {
      setOutcome(answer);
    }
  };

  // The chosen shade is kept whole, so a later search that leaves it out does not lose it
  const chooseShade = (shadeId: string) => {
    const shade: ITintShade | undefined = search.shades.find((found) => found.id === shadeId);
    return shade ? choose({ shade }) : Promise.resolve();
  };
  return { search, packs, loadError, choice, choose, chooseShade, ...outcome };
}
