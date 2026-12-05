import { z } from "zod";

/** labels.exportPdf and labels.print (spec 002 contracts, T078). */
const labelRequest = {
  variantIds: z.array(z.string().min(1)).max(1000),
  layout: z.enum(["sheet65", "single"]),
  kind: z.enum(["barcode", "shelf"]),
};

export const labelsPrintInput = z.object(labelRequest);
export type LabelsPrintInput = z.infer<typeof labelsPrintInput>;

export const labelsExportPdfInput = z.object({
  ...labelRequest,
  filePath: z.string().min(1).max(1000),
});
export type LabelsExportPdfInput = z.infer<typeof labelsExportPdfInput>;
