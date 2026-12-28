import { Box, Select, Text } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../shared/text/strings";
import type { ILabelledSelectProps } from "./types";

export const NONE_OPTION = { value: "none", label: uiText.family.none };
const NONE = NONE_OPTION.value;

export function LabelledSelect({
  testIds,
  label,
  value,
  options,
  isInvalid = false,
  errorId,
  onChange,
}: ILabelledSelectProps) {
  return (
    <Box flexGrow="1" asChild>
      <label>
        <Text as="div" size="2" weight="bold" mb="1">
          {label}
        </Text>
        <Select.Root
          value={value || NONE}
          onValueChange={(chosen) => onChange(chosen === NONE ? "" : chosen)}
        >
          <Select.Trigger
            data-testid={testIds.select}
            className="shopos-full-width"
            aria-label={label}
            {...invalidFieldProps(Boolean(isInvalid && errorId), errorId ?? "")}
          />
          <Select.Content>
            {options.map((option) => (
              <Select.Item data-testid={testIds.option} key={option.value} value={option.value}>
                {option.label}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </label>
    </Box>
  );
}
