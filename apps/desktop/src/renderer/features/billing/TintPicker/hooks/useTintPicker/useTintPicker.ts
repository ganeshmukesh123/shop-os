import { useEffect, useRef, useState } from "react";
import type { IVariant } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import { useShadeSearch } from "../useShadeSearch";
import { NO_OUTCOME, resolveOutcome } from "./resolveOutcome";
import type { IResolveOutcome } from "./types";

/**
 * The tinting desk's state (spec 002 T064): the product's cans, the shades matching what is
 * typed, and, once a shade and a can are chosen, tint.resolve's answer or "no formula".
 */
export function useTintPicker(familyId: string) {
  const search = useShadeSearch();
  const [packs, setPacks] = useState<IVariant[]>([]);
  const [choice, setChoice] = useState({ shadeId: "", packId: "" });
  const [outcome, setOutcome] = useState<IResolveOutcome>(NO_OUTCOME);
  // Numbers each choice, so a slow reply for Sky Blue never lands under Rose chosen after it
  const latestRequest = useRef(0);

  // Read the product's cans from main once, when the desk opens
  useEffect(() => {
    void call("families.get", { id: familyId }).then((detail) =>
      setPacks(detail.variants.filter((variant) => variant.isActive && !variant.mergedIntoId)),
    );
  }, [familyId]);

  const choose = async (change: Partial<typeof choice>) => {
    const next = { ...choice, ...change };
    latestRequest.current += 1;
    const requestNumber = latestRequest.current;
    setChoice(next);
    setOutcome(NO_OUTCOME);
    const isIncomplete = next.shadeId === "" || next.packId === "";
    if (isIncomplete) {
      return;
    }
    const input = { productFamilyId: familyId, shadeId: next.shadeId, packVariantId: next.packId };
    const answer = await resolveOutcome(input);
    const isLatest = requestNumber === latestRequest.current;
    if (isLatest) {
      setOutcome(answer);
    }
  };

  const shade = search.shades.find((candidate) => candidate.id === choice.shadeId) ?? null;
  return { ...search, packs, choice, choose, shade, ...outcome };
}
