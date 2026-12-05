import { Select } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { CHARGE_UNITS } from "../../constants";
import type { IChargeUnitSelectProps } from "./types";

/** Litre, ml or kg for one charge row; a stored rule in another unit keeps it (decision 1a). */
export function ChargeUnitSelect({ unit, onChange }: IChargeUnitSelectProps) {
  const text = uiText.tinting.charges;
  const isListed = CHARGE_UNITS.some((code) => code === unit);
  const units = isListed ? [...CHARGE_UNITS] : [...CHARGE_UNITS, unit];
  return (
    <Select.Root value={unit} onValueChange={onChange}>
      <Select.Trigger aria-label={text.unit} />
      <Select.Content>
        {units.map((code) => (
          <Select.Item key={code} value={code}>
            {text.unitLabels[code] ?? code}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
