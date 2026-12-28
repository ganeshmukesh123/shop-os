import { Box, Flex, Text, TextField } from "@radix-ui/themes";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { uiText } from "../../../../../shared/text/strings";
import type { IBillFilter } from "../../types";
import type { IBillsFiltersProps } from "./types";
import { BILLS_FILTERS_TEST_IDS as TEST_IDS } from "./constants";

/** The four ways to find a bill (FR-016): its number, a date range and the customer's name. */
export function BillsFilters({ filter, onChange }: IBillsFiltersProps) {
  const box = (fieldName: keyof IBillFilter, label: string, type: "text" | "date") => (
    <TextField.Root
      data-testid={TEST_IDS.filterInput}
      size="3"
      type={type}
      aria-label={label}
      placeholder={type === "text" ? label : undefined}
      value={filter[fieldName]}
      onChange={(changeEvent) => onChange({ ...filter, [fieldName]: changeEvent.target.value })}
    />
  );
  const textField = (fieldName: keyof IBillFilter, label: string) => (
    <Box width={LAYOUT.billFilterFieldWidth}>{box(fieldName, label, "text")}</Box>
  );
  /** A date box ignores a placeholder, so its name is written above it. */
  const dateField = (fieldName: keyof IBillFilter, label: string) => (
    <Box width={LAYOUT.billFilterFieldWidth}>
      <Text data-testid={TEST_IDS.dateLabel} as="label" size="2" weight="bold">
        {label}
        {box(fieldName, label, "date")}
      </Text>
    </Box>
  );
  return (
    <Flex gap="3" wrap="wrap" align="end">
      {textField("number", uiText.bills.number)}
      {dateField("from", uiText.bills.from)}
      {dateField("to", uiText.bills.to)}
      {textField("customer", uiText.bills.customer)}
    </Flex>
  );
}
