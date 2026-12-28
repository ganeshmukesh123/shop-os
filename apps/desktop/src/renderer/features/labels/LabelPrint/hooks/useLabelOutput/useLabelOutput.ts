import { useState } from "react";
import { call, messageOf } from "../../../../../shared/api/api";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { LabelKind, LabelLayout } from "../../types";

/** The layout and kind, and sending the labels to a PDF or the printer (T081). */
export function useLabelOutput(variantIds: readonly string[], onDone: (summary: string) => void) {
  const [layout, setLayout] = useState<LabelLayout>("sheet65");
  const [kind, setKind] = useState<LabelKind>("barcode");
  const [error, setError] = useState<string | null>(null);
  const request = () => ({ variantIds: [...variantIds], layout, kind });
  const run = async (send: () => Promise<string | null>) => {
    try {
      const summary = await send();
      if (summary) onDone(summary);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };
  const exportPdf = () =>
    run(async () => {
      const picked = await call("system.pickPdfPath", { defaultName: "labels.pdf" });
      if (!picked.path) return null;
      const saved = await call("labels.exportPdf", { ...request(), filePath: picked.path });
      return fillText(uiText.labels.exported, { path: saved.filePath });
    });
  const print = () =>
    run(async () =>
      fillText(uiText.labels.printed, {
        count: (await call("labels.print", request())).printed,
      }),
    );
  return { layout, setLayout, kind, setKind, error, exportPdf, print };
}
