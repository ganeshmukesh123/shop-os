import { Button, Flex, TextField } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { chargeRowIssues } from "../../chargeRows";
import { CHARGES_ERROR_ID } from "../../constants";
import { ChargeUnitSelect } from "../ChargeUnitSelect";
import type { IChargeRowProps } from "./types";

/** One pack size and its charge, as typed (spec 002 T066). */
export function ChargeRow({ row, isRefused, onChange, onRemove }: IChargeRowProps) {
  const text = uiText.tinting.charges;
  const issues = chargeRowIssues(row);
  return (
    <Flex gap="3" align="center">
      <TextField.Root
        aria-label={text.packSize}
        placeholder={uiText.placeholders.tint.packSize}
        inputMode="decimal"
        value={row.sizeText}
        {...invalidFieldProps(isRefused && issues.isSizeInvalid, CHARGES_ERROR_ID)}
        onChange={(event) => onChange({ sizeText: event.target.value })}
      />
      <ChargeUnitSelect unit={row.unit} onChange={(unit) => onChange({ unit })} />
      <TextField.Root
        aria-label={text.charge}
        placeholder={uiText.placeholders.tint.charge}
        inputMode="decimal"
        value={row.chargeText}
        {...invalidFieldProps(isRefused && issues.isChargeInvalid, CHARGES_ERROR_ID)}
        onChange={(event) => onChange({ chargeText: event.target.value })}
      />
      <Button size="2" variant="ghost" color="gray" onClick={onRemove}>
        {text.remove}
      </Button>
    </Flex>
  );
}
