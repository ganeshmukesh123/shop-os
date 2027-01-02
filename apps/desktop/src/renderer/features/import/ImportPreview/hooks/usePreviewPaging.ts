import { useCallback, useEffect, useRef, useState } from "react";
import type { IImportPreviewRow } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../../shared/api/api";

export const PREVIEW_PAGE_SIZE = 50;

export function isPreviewExpiredError(caughtError: unknown): boolean {
  return caughtError instanceof ApiError && caughtError.code === "PREVIEW_EXPIRED";
}

interface IPagingState {
  pageOffset: number;
  pageRows: IImportPreviewRow[];
  pageError: string | null;
  isPreviewExpired: boolean;
}

const initialPagingState = (firstRows?: readonly IImportPreviewRow[]): IPagingState => ({
  pageOffset: 0,
  pageRows: [...(firstRows ?? [])],
  pageError: null,
  isPreviewExpired: false,
});

async function runPageFetch(
  previewId: string,
  nextOffset: number,
  isStale: () => boolean,
  updateState: (updater: (previous: IPagingState) => IPagingState) => void,
): Promise<void> {
  try {
    const page = await call("import.preview.rows", {
      previewId,
      offset: nextOffset,
      limit: PREVIEW_PAGE_SIZE,
    });
    if (!isStale()) {
      updateState(() => ({
        pageOffset: nextOffset,
        pageRows: page.rows,
        pageError: null,
        isPreviewExpired: false,
      }));
    }
  } catch (caughtError) {
    if (!isStale()) {
      updateState((previous) => ({
        ...previous,
        pageError: messageOf(caughtError),
        isPreviewExpired: isPreviewExpiredError(caughtError),
      }));
    }
  }
}

/** Paging over import preview rows with staleness guards and error capture (spec 020 M5). */
export function usePreviewPaging(
  previewId: string | null,
  firstRows?: readonly IImportPreviewRow[],
) {
  const [state, setState] = useState<IPagingState>(() => initialPagingState(firstRows));
  const activePreviewIdRef = useRef<string | null>(previewId);
  const latestFirstRowsRef = useRef<readonly IImportPreviewRow[] | undefined>(firstRows);
  const requestSeqRef = useRef(0);

  activePreviewIdRef.current = previewId;
  latestFirstRowsRef.current = firstRows;

  useEffect(() => {
    requestSeqRef.current += 1;
    setState(initialPagingState(latestFirstRowsRef.current));
  }, [previewId]);

  const goToOffset = useCallback(
    async (nextOffset: number) => {
      if (!previewId) return;
      const requestedPreviewId = previewId;
      const requestSeq = requestSeqRef.current + 1;
      requestSeqRef.current = requestSeq;
      setState((previous) => ({ ...previous, pageError: null, isPreviewExpired: false }));
      const isStale = () =>
        activePreviewIdRef.current !== requestedPreviewId || requestSeqRef.current !== requestSeq;
      await runPageFetch(requestedPreviewId, nextOffset, isStale, setState);
    },
    [previewId],
  );

  return { ...state, goToOffset };
}
