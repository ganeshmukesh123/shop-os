/** What a screen reader is told about a field marked invalid: the message it points at. */
export function errorSaidFor(field: HTMLElement): string | null {
  if (field.getAttribute("aria-invalid") !== "true") return null;
  const ids = (field.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids.map((id) => field.ownerDocument.getElementById(id)?.textContent ?? "").join(" ");
}
