export function validPin(pin: string): boolean {
  return /^[0-9]{4,6}$/.test(pin);
}

export function lockoutMs(failedAttempts: number): number {
  if (!Number.isSafeInteger(failedAttempts) || failedAttempts < 0)
    throw new RangeError("Invalid failure count");
  return failedAttempts < 5 ? 0 : Math.min(900_000, 30_000 * 2 ** (failedAttempts - 5));
}
