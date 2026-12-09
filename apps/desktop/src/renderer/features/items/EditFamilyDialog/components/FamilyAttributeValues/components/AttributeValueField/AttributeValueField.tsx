import { Badge, Box, Flex, Text, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import { attributeName } from "../../../../../FamilyForm/components/AxisPicker";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS as TEST_IDS } from "../../constants";
import type { IAttributeValueFieldProps } from "../../types";

const TEXT = uiText.editFamily;

/** One attribute: its saved values as words, then a field for values to add. */
export function AttributeValueField({
  axisKey,
  savedValues,
  valuesText,
  onChange,
}: IAttributeValueFieldProps) {
  const attribute = attributeName(axisKey);
  return (
    <Box>
      <Flex gap="1" align="center" wrap="wrap" mb="1">
        <Text size="2" weight="bold">
          {attribute}
        </Text>
        <Text size="1" color="gray">
          {TEXT.existingValues}
        </Text>
        {savedValues.map((value) => (
          <Badge data-testid={TEST_IDS.valueBadge} key={value} color="gray" variant="soft">
            {value}
          </Badge>
        ))}
      </Flex>
      <TextField.Root
        data-testid={TEST_IDS.newValueInput}
        aria-label={fillText(TEXT.newValues, { attribute })}
        placeholder={TEXT.newValuesHint}
        value={valuesText}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
    </Box>
  );
}
