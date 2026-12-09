import { Button, Flex, Heading, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { existingValuesText } from "../../../AddVariantsForm/addVariantsDraft";
import { parseAxisValues } from "../../../FamilyForm/useFamilyForm/familyDraft";
import { AttributeValueField } from "./components/AttributeValueField";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyAttributeValuesProps } from "./types";

const TEXT = uiText.editFamily;

/**
 * Each attribute's saved values as words, and a field to add more (spec 021 FR-014): values are
 * only added, never renamed or removed, so existing items keep their names.
 */
export function FamilyAttributeValues(props: IFamilyAttributeValuesProps) {
  const { axisKeys } = props.detail.family;
  const savedText = existingValuesText(axisKeys, props.detail.variants);
  return (
    <Flex direction="column" gap="3">
      <Heading as="h3" size="2">
        {TEXT.valuesTitle}
      </Heading>
      {axisKeys.map((axisKey) => (
        <AttributeValueField
          key={axisKey}
          axisKey={axisKey}
          savedValues={parseAxisValues(savedText[axisKey] ?? "")}
          valuesText={props.newValuesText[axisKey] ?? ""}
          onChange={(valuesText) => props.onNewValuesChange(axisKey, valuesText)}
        />
      ))}
      <Flex gap="3" align="center">
        <Button
          data-testid={TEST_IDS.showCombinationsButton}
          variant="soft"
          onClick={props.onShowCombinations}
        >
          {TEXT.showCombinations}
        </Button>
        {props.isNoneNew && (
          <Text data-testid={TEST_IDS.noneNewText} size="2" color="gray">
            {TEXT.noneNew}
          </Text>
        )}
      </Flex>
    </Flex>
  );
}
