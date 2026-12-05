import { CoreError, PREVIEW_LIFETIME_MS } from "@shopos/core";
import { newId } from "../../db/ids";

/**
 * Previews waiting for their commit, kept in memory for 30 minutes (spec 002 T076). Nothing of a
 * preview is in the database, so closing the app simply forgets it.
 */
export class PreviewStore<TPreview> {
  private readonly previews = new Map<string, { preview: TPreview; expiresAt: number }>();

  constructor(private readonly nowMs: () => number) {}

  put(preview: TPreview): string {
    this.forgetExpired();
    const previewId = newId();
    this.previews.set(previewId, { preview, expiresAt: this.nowMs() + PREVIEW_LIFETIME_MS });
    return previewId;
  }

  /** The preview, or PREVIEW_EXPIRED when it is unknown or older than 30 minutes. */
  get(previewId: string): TPreview {
    const kept = this.previews.get(previewId);
    if (!kept || kept.expiresAt <= this.nowMs()) {
      throw new CoreError("PREVIEW_EXPIRED", "This preview has expired. Open the file again");
    }
    return kept.preview;
  }

  forget(previewId: string): void {
    this.previews.delete(previewId);
  }

  private forgetExpired(): void {
    const now = this.nowMs();
    [...this.previews.entries()]
      .filter(([, kept]) => kept.expiresAt <= now)
      .forEach(([previewId]) => this.previews.delete(previewId));
  }
}
