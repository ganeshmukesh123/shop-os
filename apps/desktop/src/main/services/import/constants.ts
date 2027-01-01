/**
 * The largest item or shade file an import reads: 10 MB (spec 002 FR-011, research OI-8). A CSV
 * of the 50,000 variants the plan scales to is about 4 MB, so this leaves room; a larger file is
 * refused before it is parsed, because parsing runs on the main process and holds the counter.
 */
export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

/** PREVIEW_EXPIRED when the shop's items changed between a preview and its commit. */
export const PREVIEW_CHANGED_MESSAGE =
  "The shop's items changed since this preview. Open the file again";

/** PREVIEW_EXPIRED when the source file changed or disappeared between preview and commit (FR-014). */
export const SOURCE_CHANGED_MESSAGE = "The file changed since this preview. Open the file again";
