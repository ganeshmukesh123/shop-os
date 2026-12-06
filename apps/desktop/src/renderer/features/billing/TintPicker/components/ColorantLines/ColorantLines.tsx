import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { CUSTOM_SHADE_ERROR_ID } from "../../constants";
import { missingShadeFields } from "../../hooks/useCustomShade";
import { ColorantFinder } from "../ColorantFinder";
import type { IColorantLinesProps } from "./types";

/** The colorants chosen, each with its amount in ml for one can, and the finder to add more (T064). */
export function ColorantLines({ form }: IColorantLinesProps) {
  const text = uiText.bill.tintPicker.custom;
  const { isAmountMissing } = missingShadeFields(form.draft, form.error);
  const setAmount = (itemId: string, amountText: string) =>
    form.change({
      colorants: form.draft.colorants.map((colorant) =>
        colorant.item.id === itemId ? { ...colorant, amountText } : colorant,
      ),
    });
  return (
    <Flex direction="column" gap="2">
      {form.draft.colorants.map(({ item, amountText }) => (
        <Flex key={item.id} gap="3" align="center">
          <Text weight="medium">{item.name}</Text>
          <TextField.Root
            aria-label={text.amountFor.replace("{colorant}", item.name)}
            inputMode="decimal"
            value={amountText}
            placeholder={uiText.placeholders.tint.colorantAmount}
            {...invalidFieldProps(isAmountMissing(amountText), CUSTOM_SHADE_ERROR_ID)}
            onChange={(event) => setAmount(item.id, event.target.value)}
          />
          <Button
            size="2"
            variant="ghost"
            color="gray"
            aria-label={text.removeColorant.replace("{colorant}", item.name)}
            onClick={() => form.removeColorant(item.id)}
          >
            {text.remove}
          </Button>
        </Flex>
      ))}
      <ColorantFinder form={form} />
    </Flex>
  );
}
