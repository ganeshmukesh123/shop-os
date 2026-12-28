import { Button, Flex, TextField } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { ChargeUnitSelect } from "../ChargeUnitSelect";
import type { IChargeRowProps } from "./types";
import { CHARGE_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One pack size and its charge, as typed (spec 002 T066). */
export function ChargeRow({ row, issues, errorId, onChange, onRemove }: IChargeRowProps) {
  const text = uiText.tinting.charges;
  return (
    <Flex gap="3" align="center">
      <TextField.Root
        data-testid={TEST_IDS.packSizeInput}
        aria-label={text.packSize}
        placeholder={uiText.placeholders.tint.packSize}
        inputMode="decimal"
        value={row.sizeText}
        {...invalidFieldProps(issues.isSizeInvalid, errorId)}
        onChange={(event) => onChange({ sizeText: event.target.value })}
      />
      <ChargeUnitSelect unit={row.unit} onChange={(unit) => onChange({ unit })} />
      <TextField.Root
        data-testid={TEST_IDS.chargeInput}
        aria-label={text.charge}
        placeholder={uiText.placeholders.tint.charge}
        inputMode="decimal"
        value={row.chargeText}
        {...invalidFieldProps(issues.isChargeInvalid, errorId)}
        onChange={(event) => onChange({ chargeText: event.target.value })}
      />
      <Button size="2" variant="ghost" color="gray" onClick={onRemove}>
        {text.remove}
      </Button>
    </Flex>
  );
}
