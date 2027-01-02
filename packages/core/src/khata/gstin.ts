const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GSTIN_FORMAT_RE = /^([0-3][0-9]|97|99)[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/**
 * Computes the base-36 GSTIN check character from the first 14 uppercase characters.
 * Note (OI-1): treated as a warning until verified on 20 real distributor GSTINs.
 */
export function gstinCheckCharacter(first14: string): string {
  const normalized = first14.trim().toUpperCase();
  if (normalized.length !== 14) return "";
  let sum = 0;
  for (let index = 0; index < 14; index += 1) {
    const codePoint = GSTIN_CHARS.indexOf(normalized[index]!);
    if (codePoint < 0) return "";
    const factor = index % 2 === 0 ? 1 : 2;
    const product = codePoint * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  const checkIndex = (36 - (sum % 36)) % 36;
  return GSTIN_CHARS[checkIndex]!;
}

export function isValidGstinFormat(gstin: string): boolean {
  const normalized = gstin.trim().toUpperCase();
  if (!GSTIN_FORMAT_RE.test(normalized)) return false;
  const stateCode = Number(normalized.slice(0, 2));
  const isKnownState = (stateCode >= 1 && stateCode <= 38) || stateCode === 97 || stateCode === 99;
  if (!isKnownState) return false;
  return gstinCheckCharacter(normalized.slice(0, 14)) === normalized[14];
}

export function inspectGstin(gstin: string): {
  normalized: string;
  formatValid: boolean;
  checksumValid: boolean;
  stateCode: string | null;
} {
  const normalized = gstin.trim().toUpperCase();
  const formatValid = GSTIN_FORMAT_RE.test(normalized);
  const stateCode = formatValid ? normalized.slice(0, 2) : null;
  const stateNumber = stateCode ? Number(stateCode) : 0;
  const isKnownState =
    (stateNumber >= 1 && stateNumber <= 38) || stateNumber === 97 || stateNumber === 99;
  const checksumValid =
    formatValid && isKnownState && gstinCheckCharacter(normalized.slice(0, 14)) === normalized[14];
  return {
    normalized,
    formatValid: formatValid && isKnownState,
    checksumValid,
    stateCode: isKnownState ? stateCode : null,
  };
}
