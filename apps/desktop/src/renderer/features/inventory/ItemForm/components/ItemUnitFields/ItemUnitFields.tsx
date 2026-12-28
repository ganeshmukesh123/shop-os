import { Box, Checkbox, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { UNITS } from "@shopos/core";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { CUSTOM_UNIT_OPTION } from "../../constants";
import type { IItemUnitFieldsProps } from "./types";
import { ITEM_UNIT_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** The unit list, the custom unit name, and whether decimal quantities are allowed. */
export function ItemUnitFields({
  fields,
  isUnitInvalid = false,
  errorId = "",
}: IItemUnitFieldsProps) {
  const isCustomUnit = fields.unitChoice === CUSTOM_UNIT_OPTION;
  return (
    <>
      <Flex gap="3">
        <Box flexGrow="1" asChild>
          <label>
            <Text as="div" size="2" weight="bold" mb="1">
              {uiText.form.unit} *
            </Text>
            <Select.Root value={fields.unitChoice} onValueChange={fields.chooseUnit}>
              <Select.Trigger
                data-testid={TEST_IDS.unitSelect}
                className="shopos-full-width"
                aria-label={uiText.form.unit}
                {...invalidFieldProps(isUnitInvalid && !isCustomUnit, errorId)}
              />
              <Select.Content>
                {UNITS.map((unitOption) => (
                  <Select.Item
                    data-testid={TEST_IDS.unitOption}
                    key={unitOption}
                    value={unitOption}
                  >
                    {unitOption}
                  </Select.Item>
                ))}
                <Select.Item data-testid={TEST_IDS.customUnitOption} value={CUSTOM_UNIT_OPTION}>
                  {uiText.form.customUnitOption}
                </Select.Item>
              </Select.Content>
            </Select.Root>
          </label>
        </Box>
        {isCustomUnit && (
          <Box flexGrow="1" asChild>
            <label>
              <Text as="div" size="2" weight="bold" mb="1">
                {uiText.form.customUnit}
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.customUnitNameInput}
                size="3"
                maxLength={20}
                value={fields.customUnit}
                placeholder={uiText.placeholders.item.customUnit}
                {...invalidFieldProps(isUnitInvalid, errorId)}
                onChange={(changeEvent) => fields.setCustomUnit(changeEvent.target.value)}
              />
            </label>
          </Box>
        )}
      </Flex>
      <Text as="label" size="2">
        <Flex gap="2" align="center">
          <Checkbox
            data-testid={TEST_IDS.allowDecimalCheckbox}
            checked={fields.allowsDecimal}
            disabled={fields.isEditing || !isCustomUnit}
            onCheckedChange={(checkedState) => fields.setAllowsDecimal(checkedState === true)}
          />
          {uiText.form.allowsDecimal}
        </Flex>
      </Text>
    </>
  );
}
