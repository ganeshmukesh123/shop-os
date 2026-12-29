import { Select } from "@radix-ui/themes";
import type { IInlineSelectProps } from "./types";

/** Compact inline Radix Select for per-row attributes in ItemNamesPanel (spec 002 T049). */
export function InlineSelect<TValue extends string>({
  testIds,
  label,
  value,
  options,
  isDisabled,
  onChange,
}: IInlineSelectProps<TValue>) {
  return (
    <Select.Root
      size="1"
      value={value}
      disabled={isDisabled}
      onValueChange={(chosen) => onChange(chosen as TValue)}
    >
      <Select.Trigger data-testid={testIds.select} aria-label={label} />
      <Select.Content>
        {options.map((option) => (
          <Select.Item data-testid={testIds.option} key={option.value} value={option.value}>
            {option.label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
