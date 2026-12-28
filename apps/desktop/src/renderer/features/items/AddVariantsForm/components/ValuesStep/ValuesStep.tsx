import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { AxisValueFields } from "../AxisValueFields";
import type { IValuesStepProps } from "./types";
import { VALUES_STEP_TEST_IDS as TEST_IDS } from "./constants";

/** The family's attribute values and Preview, or why a family without attributes has none. */
export function ValuesStep({ axisKeys, valuesText, onChange, onPreview }: IValuesStepProps) {
  const text = uiText.family;
  if (axisKeys.length === 0) {
    return (
      <StatusMessage
        testId={TEST_IDS.noAttributesMessage}
        role="neutral"
        label={text.addVariants.noneNewLabel}
      >
        {text.addVariants.noAttributes}
      </StatusMessage>
    );
  }
  return (
    <>
      <AxisValueFields axisKeys={axisKeys} valuesText={valuesText} onChange={onChange} />
      <Flex>
        <Button
          data-testid={TEST_IDS.showCombinationsButton}
          size="3"
          variant="soft"
          onClick={onPreview}
        >
          {text.preview}
        </Button>
      </Flex>
    </>
  );
}
