import { CoreError } from "../errors";

export const SHADE_CODE_MAX_LENGTH = 20;
export const SHADE_NAME_MAX_LENGTH = 60;

/** Canonical comparison form for a shade code: trimmed, single-spaced, upper-case (spec 020 FR-008). */
export function canonicalShadeCode(rawCode: string): string {
  return rawCode.trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Normalise a shade code typed at the counter (spec 020 research D3, FR-005):
 * trim outer whitespace, collapse inner runs to one space, and upper-case.
 */
export function normaliseShadeCode(rawCode: string): string {
  const cleanedCode = canonicalShadeCode(rawCode);
  const isInvalidLength = cleanedCode.length === 0 || cleanedCode.length > SHADE_CODE_MAX_LENGTH;
  if (isInvalidLength) {
    throw new CoreError(
      "INVALID_SHADE_CODE",
      `Shade code must be 1 to ${SHADE_CODE_MAX_LENGTH} characters`,
    );
  }
  return cleanedCode;
}

/**
 * Normalise an optional shade name: trim and collapse inner spaces, or fall back to the
 * normalised shade code when blank (tint_shade.shade_name requires 1 to 60 characters).
 */
export function normaliseShadeName(
  rawName: string | null | undefined,
  fallbackCode: string,
): string {
  const cleanedName = (rawName ?? "").trim().replace(/\s+/g, " ");
  const isBlankName = cleanedName.length === 0;
  if (isBlankName) {
    return normaliseShadeCode(fallbackCode);
  }
  const isTooLong = cleanedName.length > SHADE_NAME_MAX_LENGTH;
  if (isTooLong) {
    throw new CoreError(
      "INVALID_FIELD",
      `Shade name must be ${SHADE_NAME_MAX_LENGTH} characters or fewer`,
    );
  }
  return cleanedName;
}
