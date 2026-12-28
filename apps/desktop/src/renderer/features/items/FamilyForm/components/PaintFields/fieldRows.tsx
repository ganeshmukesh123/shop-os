import { Box, Checkbox, Flex, Select, Text, TextField } from "@radix-ui/themes";
import type { ICheckboxRowProps, ISelectRowProps, ITextFieldRowProps } from "./types";
import { PAINT_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** A labelled text field (the label names the field for screen readers too). */
export function TextFieldRow({
  label,
  value,
  placeholder,
  inputMode,
  maxLength,
  required,
  onChange,
}: ITextFieldRowProps) {
  return (
    <Box flexGrow="1" asChild>
      <label>
        <Text as="div" size="2" weight="bold" mb="1">
          {label}
        </Text>
        <TextField.Root
          data-testid={TEST_IDS.textInput}
          size="3"
          aria-label={label}
          inputMode={inputMode}
          maxLength={maxLength}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(changeEvent) => onChange(changeEvent.target.value)}
        />
      </label>
    </Box>
  );
}

/** A labelled Radix Select; an empty value shows the placeholder until one is chosen. */
export function SelectRow(props: ISelectRowProps) {
  const { label, value, placeholder, options, required, onChange } = props;
  return (
    <Box flexGrow="1" asChild>
      <label>
        <Text as="div" size="2" weight="bold" mb="1">
          {label}
        </Text>
        <Select.Root value={value || undefined} required={required} onValueChange={onChange}>
          <Select.Trigger
            data-testid={TEST_IDS.select}
            className="shopos-full-width"
            placeholder={placeholder}
            aria-label={label}
          />
          <Select.Content>
            {options.map((option) => (
              <Select.Item data-testid={TEST_IDS.option} key={option.value} value={option.value}>
                {option.label}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </label>
    </Box>
  );
}

export function CheckboxRow({ label, isChecked, onChange }: ICheckboxRowProps) {
  return (
    <Text as="label" size="2">
      <Flex gap="2" align="center">
        <Checkbox
          data-testid={TEST_IDS.checkbox}
          checked={isChecked}
          onCheckedChange={(state) => onChange(state === true)}
        />
        {label}
      </Flex>
    </Text>
  );
}
