/**
 * Props for a form field: when it is invalid, mark it so and point a screen reader at the message
 * that says why (the message needs the same id).
 */
export function invalidFieldProps(isInvalid: boolean, messageId: string) {
  return isInvalid ? { "aria-invalid": true, "aria-describedby": messageId } : {};
}
