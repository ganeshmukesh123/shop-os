import { Box, DataList, Heading, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS } from "../../constants";
import type { IPaintSummaryProps } from "../../types";
import { paintRows } from "./paintRows";

const TEXT = uiText.editFamily;

/** The paint and safety fields as saved; this form shows them and does not change them. */
export function PaintSummary({ variants, isPaint }: IPaintSummaryProps) {
  return (
    <Box>
      <Heading as="h3" size="2" mb="1">
        {isPaint ? TEXT.paintTitle : TEXT.warrantyTitle}
      </Heading>
      <Text as="p" size="1" color="gray" mb="2">
        {TEXT.paintReadOnly}
      </Text>
      <DataList.Root data-testid={TEST_IDS.paintList} size="1">
        {paintRows(variants, isPaint).map((paintRow) => (
          <DataList.Item key={paintRow.label}>
            <DataList.Label>{paintRow.label}</DataList.Label>
            <DataList.Value>{paintRow.value}</DataList.Value>
          </DataList.Item>
        ))}
      </DataList.Root>
    </Box>
  );
}
