import { Flex, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { attributeName } from "../../../FamilyForm/components/AxisPicker";
import type { IAxisValueFieldsProps } from "./types";

/** One comma-separated values field per attribute of the family (its attributes are fixed). */
export function AxisValueFields({ axisKeys, valuesText, onChange }: IAxisValueFieldsProps) {
  return (
    <Flex direction="column" gap="2">
      {axisKeys.map((key) => (
        <TextField.Root
          key={key}
          size="3"
          aria-label={fillText(uiText.family.values, { attribute: attributeName(key) })}
          placeholder={fillText(uiText.family.values, { attribute: attributeName(key) })}
          value={valuesText[key] ?? ""}
          onChange={(changeEvent) => onChange(key, changeEvent.target.value)}
        />
      ))}
    </Flex>
  );
}
