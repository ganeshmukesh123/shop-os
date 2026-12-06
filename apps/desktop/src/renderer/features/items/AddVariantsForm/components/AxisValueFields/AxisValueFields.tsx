import { Flex, Text, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { attributeName } from "../../../FamilyForm/components/AxisPicker";
import type { IAxisValueFieldsProps } from "./types";
import { AXIS_VALUE_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** One comma-separated values field per attribute, named by a label above it (its attributes are fixed). */
export function AxisValueFields({ axisKeys, valuesText, onChange }: IAxisValueFieldsProps) {
  return (
    <Flex direction="column" gap="2">
      {axisKeys.map((key) => (
        <Text data-testid={TEST_IDS.valuesLabel} key={key} as="label" size="2" weight="medium">
          {fillText(uiText.family.values, { attribute: attributeName(key) })}
          <TextField.Root
            data-testid={TEST_IDS.valuesInput}
            mt="1"
            size="3"
            value={valuesText[key] ?? ""}
            placeholder={uiText.placeholders.axisExamples[key]}
            onChange={(changeEvent) => onChange(key, changeEvent.target.value)}
          />
        </Text>
      ))}
    </Flex>
  );
}
