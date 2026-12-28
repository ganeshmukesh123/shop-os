/**
 * Props for a form field: when it is invalid, mark it so and point a screen reader at the message
 * that says why (the message needs the same id). Keeps any existing describedById alongside it.
 */
export function invalidFieldProps(isInvalid: boolean, messageId: string, describedById?: string) {
  const hasError = isInvalid && messageId !== "";
  const ids = [describedById, hasError ? messageId : undefined].filter(Boolean).join(" ");
  return {
    ...(hasError ? { "aria-invalid": true } : {}),
    ...(ids ? { "aria-describedby": ids } : {}),
  };
}
