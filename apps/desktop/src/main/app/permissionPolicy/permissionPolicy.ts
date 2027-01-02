import type { Session } from "electron";
import { ALLOWED_PERMISSIONS, MICROPHONE_ARM_MS } from "./constants";

export type IPermissionSession = Pick<
  Session,
  "setPermissionRequestHandler" | "setPermissionCheckHandler"
>;

export interface IMicrophoneArm {
  arm(): number;
  disarm(): void;
  isArmed(): boolean;
  armedUntilMs(): number;
}

export interface IPermissionPolicyOptions {
  /** Trusted page URLs for the app's own origin (same list used by IPC sender validation). */
  trustedUrls?: readonly string[];
  /** Temporary microphone arm controller driven by `reports.armMicrophone`. */
  microphoneArm?: IMicrophoneArm;
}

export function createMicrophoneArm(now: () => number = () => Date.now()): IMicrophoneArm {
  let deadlineMs = 0;
  return {
    arm() {
      deadlineMs = now() + MICROPHONE_ARM_MS;
      return deadlineMs;
    },
    disarm() {
      deadlineMs = 0;
    },
    isArmed() {
      return now() < deadlineMs;
    },
    armedUntilMs() {
      return deadlineMs;
    },
  };
}

function parseUrl(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
}

function matchesTrustedUrl(candidate: string, trustedUrls: readonly string[]): boolean {
  if (!candidate) return false;
  if (candidate === "file://") {
    return trustedUrls.some((trustedUrl) => parseUrl(trustedUrl)?.protocol === "file:");
  }
  const parsedCandidate = parseUrl(candidate);
  if (!parsedCandidate) return false;
  return trustedUrls.some((trustedUrl) => {
    const parsedTrusted = parseUrl(trustedUrl);
    if (!parsedTrusted) return false;
    if (parsedTrusted.protocol === "file:") {
      return (
        parsedCandidate.protocol === "file:" &&
        parsedCandidate.host === parsedTrusted.host &&
        parsedCandidate.pathname === parsedTrusted.pathname
      );
    }
    return parsedCandidate.origin === parsedTrusted.origin;
  });
}

function isAudioOnlyRequest(details: unknown): boolean {
  const mediaTypes =
    details && typeof details === "object" && "mediaTypes" in details
      ? (details as { mediaTypes?: unknown }).mediaTypes
      : undefined;
  return (
    Array.isArray(mediaTypes) &&
    mediaTypes.length > 0 &&
    mediaTypes.every((entry) => entry === "audio")
  );
}

function isAudioOnlyCheck(details: unknown): boolean {
  const mediaType =
    details && typeof details === "object" && "mediaType" in details
      ? (details as { mediaType?: unknown }).mediaType
      : undefined;
  return mediaType === "audio";
}

function extractRequestingUrl(webContents: unknown, details: unknown): string {
  const detailUrl =
    details && typeof details === "object" && "requestingUrl" in details
      ? (details as { requestingUrl?: unknown }).requestingUrl
      : undefined;
  if (typeof detailUrl === "string" && detailUrl.length > 0) return detailUrl;
  const frameUrl =
    webContents && typeof webContents === "object" && "mainFrame" in webContents
      ? (webContents as { mainFrame?: { url?: unknown } }).mainFrame?.url
      : undefined;
  return typeof frameUrl === "string" ? frameUrl : "";
}

export function isPermissionGranted(permissionName: string): boolean {
  return ALLOWED_PERMISSIONS.has(permissionName);
}

/** Electron approves every permission request unless told otherwise (security checklist item 5). */
export function installPermissionPolicy(
  session: IPermissionSession,
  options: IPermissionPolicyOptions = {},
): void {
  const trustedUrls = options.trustedUrls ?? [];
  const microphoneArm = options.microphoneArm;

  session.setPermissionRequestHandler((webContents, permissionName, respond, details) => {
    if (isPermissionGranted(permissionName)) {
      respond(true);
      return;
    }
    const granted =
      permissionName === "media" &&
      Boolean(microphoneArm?.isArmed()) &&
      isAudioOnlyRequest(details) &&
      matchesTrustedUrl(extractRequestingUrl(webContents, details), trustedUrls);
    respond(granted);
  });

  session.setPermissionCheckHandler((webContents, permissionName, requestingOrigin, details) => {
    if (isPermissionGranted(permissionName)) return true;
    const candidate = extractRequestingUrl(webContents, details) || requestingOrigin;
    return (
      permissionName === "media" &&
      Boolean(microphoneArm?.isArmed()) &&
      isAudioOnlyCheck(details) &&
      matchesTrustedUrl(candidate, trustedUrls)
    );
  });
}
