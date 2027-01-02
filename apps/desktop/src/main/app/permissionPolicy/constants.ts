/**
 * Permissions the app may grant unconditionally. Empty on purpose: the counter app needs none
 * permanently. Feature 005 grants audio-only "media" temporarily for the app's own origin while
 * `reports.armMicrophone` is armed (2 minutes).
 */
export const ALLOWED_PERMISSIONS: ReadonlySet<string> = new Set<string>();

/** Duration (2 minutes) for which `reports.armMicrophone` allows audio-only media access. */
export const MICROPHONE_ARM_MS = 2 * 60 * 1000;
