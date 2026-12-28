import { Flex, RadioGroup, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { LabelKind, LabelLayout } from "../../types";
import type { ILabelOptionsProps } from "./types";
import { LABEL_OPTIONS_TEST_IDS as TEST_IDS } from "./constants";

/** The layout (A4 sheet or label printer) and the kind (barcode label or shelf tag) (T081). */
export function LabelOptions({ output }: ILabelOptionsProps) {
  const text = uiText.labels;
  return (
    <Flex gap="6" wrap="wrap">
      <Flex direction="column" gap="1">
        <Text weight="bold">{text.layoutLabel}</Text>
        <RadioGroup.Root
          aria-label={text.layoutLabel}
          value={output.layout}
          onValueChange={(value) => output.setLayout(value as LabelLayout)}
        >
          <RadioGroup.Item value="sheet65">{text.layouts.sheet65}</RadioGroup.Item>
          <RadioGroup.Item data-testid={TEST_IDS.singleLayoutOption} value="single">
            {text.layouts.single}
          </RadioGroup.Item>
        </RadioGroup.Root>
      </Flex>
      <Flex direction="column" gap="1">
        <Text weight="bold">{text.kindLabel}</Text>
        <RadioGroup.Root
          aria-label={text.kindLabel}
          value={output.kind}
          onValueChange={(value) => output.setKind(value as LabelKind)}
        >
          <RadioGroup.Item value="barcode">{text.kinds.barcode}</RadioGroup.Item>
          <RadioGroup.Item data-testid={TEST_IDS.shelfTagOption} value="shelf">
            {text.kinds.shelf}
          </RadioGroup.Item>
        </RadioGroup.Root>
      </Flex>
    </Flex>
  );
}
