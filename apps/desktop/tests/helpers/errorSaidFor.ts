/** What a screen reader is told about a field marked invalid: the message it points at. */
export function errorSaidFor(field: HTMLElement): string | null {
  if (field.getAttribute("aria-invalid") !== "true") return null;
  const messageId = field.getAttribute("aria-describedby") ?? "";
  return field.ownerDocument.getElementById(messageId)?.textContent ?? "";
}
