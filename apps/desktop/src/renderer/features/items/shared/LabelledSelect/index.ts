import { NONE_OPTION } from "./LabelledSelect";
export { LabelledSelect, NONE_OPTION } from "./LabelledSelect";

export function namedOptions(options: readonly { id: string; name: string }[]) {
  return [NONE_OPTION, ...options.map((option) => ({ value: option.id, label: option.name }))];
}
