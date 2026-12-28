import { useId, useState } from "react";
import { call, messageOf } from "../../../../../shared/api/api";
import { uiText } from "../../../../../shared/text/strings";

/** Resolve one issue: Resolve opens a note box on its row, Mark resolved sends it (T052). */
export function useResolveIssue(onResolved: () => void) {
  const errorId = useId();
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isNoteMissing, setIsNoteMissing] = useState(false);

  const start = (issueId: string) => {
    setResolvingId(issueId);
    setNote("");
    setError(null);
    setIsNoteMissing(false);
  };

  const updateNote = (nextNote: string) => {
    setNote(nextNote);
    if (isNoteMissing) {
      setIsNoteMissing(false);
      setError(null);
    }
  };

  const confirm = async () => {
    if (!resolvingId) return;
    if (note.trim() === "") {
      setIsNoteMissing(true);
      return setError(uiText.dataIssues.noteRequired);
    }
    setIsNoteMissing(false);
    try {
      await call("exceptions.resolve", { id: resolvingId, note: note.trim() });
      setResolvingId(null);
      onResolved();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  return { resolvingId, note, setNote: updateNote, error, errorId, isNoteMissing, start, confirm };
}
