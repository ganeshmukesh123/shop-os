import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import type { IConversionRowFieldsProps } from "../../types";
import { exampleOf } from "../../useUnitConversions";
import { CONVERSION_ROW_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** What a row is called to a screen reader: its unit, or "new unit" while none is chosen. */
const unitNameOf = (row: IConversionRowFieldsProps["row"]) =>
  row.uomCode || uiText.family.units.newUnit;

/** One alternate unit: which unit, how much of the base unit it holds, and "1 roll = 90 metre". */
export function ConversionRowFields(props: IConversionRowFieldsProps) {
  const { row, issues, errorId, baseUnit, unitOptions, onUnit, onHolds, onRemove } = props;
  const text = uiText.family.units;
  const example = exampleOf(row, baseUnit);
  return (
    <Flex gap="3" align="center" wrap="wrap">
      <Select.Root value={row.uomCode || undefined} onValueChange={onUnit}>
        <Select.Trigger
          data-testid={TEST_IDS.unitSelect}
          placeholder={text.unit}
          aria-label={fillText(text.unitFor, { unit: unitNameOf(row) })}
          {...invalidFieldProps(issues.isUnitInvalid === true, errorId)}
        />
        <Select.Content>
          {unitOptions.map((unit) => (
            <Select.Item data-testid={TEST_IDS.unitOption} key={unit.code} value={unit.code}>
              {unit.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <TextField.Root
        data-testid={TEST_IDS.holdsInput}
        inputMode="decimal"
        aria-label={fillText(text.holdsFor, { baseUnit, unit: unitNameOf(row) })}
        placeholder={fillText(text.holds, { baseUnit })}
        value={row.holdsText}
        {...invalidFieldProps(issues.isHoldsInvalid === true, errorId)}
        onChange={(changeEvent) => onHolds(changeEvent.target.value)}
      />
      {example && (
        <Text data-testid={TEST_IDS.exampleText} size="2">
          {example}
        </Text>
      )}
      <Button
        data-testid={TEST_IDS.removeButton}
        variant="soft"
        color="gray"
        aria-label={fillText(text.removeUnit, { unit: unitNameOf(row) })}
        onClick={onRemove}
      >
        {text.remove}
      </Button>
    </Flex>
  );
}
