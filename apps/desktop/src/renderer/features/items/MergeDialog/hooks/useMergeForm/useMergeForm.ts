import { useId, useState } from "react";
import type { IItem } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { uiText } from "../../../../../shared/text/strings";
import { useSurvivorSearch } from "../useSurvivorSearch";

type MergeInvalidField = "survivor" | "reason" | null;

/**
 * The merge form (spec 002 T051): find the item to keep among other active items in the same
 * unit, require a reason, then items.merge. Main checks the same rules again.
 */
export function useMergeForm(item: IItem, onMerged: (survivor: IItem) => void) {
  const errorId = useId();
  const search = useSurvivorSearch(item);
  const [survivorId, setSurvivorId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<MergeInvalidField>(null);
  const [isBusy, setIsBusy] = useState(false);
  const survivor = search.matches.find((match) => match.id === survivorId) ?? null;

  const clearInvalid = (field: Exclude<MergeInvalidField, null>) => {
    if (invalidField === field) {
      setInvalidField(null);
      setError(null);
    }
  };
  const updateQuery = (nextQuery: string) => {
    clearInvalid("survivor");
    return search.setQuery(nextQuery);
  };
  const updateSurvivorId = (nextSurvivorId: string) => {
    setSurvivorId(nextSurvivorId);
    clearInvalid("survivor");
  };
  const updateReason = (nextReason: string) => {
    setReason(nextReason);
    clearInvalid("reason");
  };

  const merge = async () => {
    if (!survivor) {
      setInvalidField("survivor");
      return setError(uiText.merge.survivorRequired);
    }
    if (reason.trim() === "") {
      setInvalidField("reason");
      return setError(uiText.merge.reasonRequired);
    }
    setInvalidField(null);
    setIsBusy(true);
    try {
      const input = { survivorId, mergedId: item.id, reason: reason.trim() };
      onMerged((await call("items.merge", input)).survivor);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    ...search,
    setQuery: updateQuery,
    survivor,
    setSurvivorId: updateSurvivorId,
    reason,
    setReason: updateReason,
    error,
    errorId,
    invalidField,
    isBusy,
    merge,
  };
}
