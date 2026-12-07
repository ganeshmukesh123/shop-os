import { Box, Select, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS, NONE_VALUE } from "../../constants";
import type { INamedSelectProps } from "../../types";

/** A category or brand choice, with "None" first (spec 021 FR-014). */
export function NamedSelect({ label, value, options, onChange }: INamedSelectProps) {
  return (
    <Box flexGrow="1" asChild>
      <label>
        <Text as="div" size="2" weight="bold" mb="1">
          {label}
        </Text>
        <Select.Root
          value={value || NONE_VALUE}
          onValueChange={(chosen) => onChange(chosen === NONE_VALUE ? "" : chosen)}
        >
          <Select.Trigger
            data-testid={TEST_IDS.select}
            className="shopos-full-width"
            aria-label={label}
          />
          <Select.Content>
            <Select.Item value={NONE_VALUE}>{uiText.family.none}</Select.Item>
            {options.map((option) => (
              <Select.Item key={option.id} value={option.id}>
                {option.name}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </label>
    </Box>
  );
}
