import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { CONVERSION_ERRORS_ID } from "../../constants";
import type { IConversionRowFieldsProps } from "../../types";
import { exampleOf } from "../../useUnitConversions";

/** What a row is called to a screen reader: its unit, or "new unit" while none is chosen. */
const unitNameOf = (row: IConversionRowFieldsProps["row"]) =>
  row.uomCode || uiText.family.units.newUnit;

/** One alternate unit: which unit, how much of the base unit it holds, and "1 roll = 90 metre". */
export function ConversionRowFields(props: IConversionRowFieldsProps) {
  const { row, issues, baseUnit, unitOptions, onUnit, onHolds, onRemove } = props;
  const text = uiText.family.units;
  const example = exampleOf(row, baseUnit);
  return (
    <Flex gap="3" align="center" wrap="wrap">
      <Select.Root value={row.uomCode || undefined} onValueChange={onUnit}>
        <Select.Trigger
          placeholder={text.unit}
          aria-label={fillText(text.unitFor, { unit: unitNameOf(row) })}
          {...invalidFieldProps(issues.isUnitInvalid === true, CONVERSION_ERRORS_ID)}
        />
        <Select.Content>
          {unitOptions.map((unit) => (
            <Select.Item key={unit.code} value={unit.code}>
              {unit.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <TextField.Root
        inputMode="decimal"
        aria-label={fillText(text.holdsFor, { baseUnit, unit: unitNameOf(row) })}
        placeholder={fillText(text.holds, { baseUnit })}
        value={row.holdsText}
        {...invalidFieldProps(issues.isHoldsInvalid === true, CONVERSION_ERRORS_ID)}
        onChange={(changeEvent) => onHolds(changeEvent.target.value)}
      />
      {example && <Text size="2">{example}</Text>}
      <Button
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
