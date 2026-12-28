import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ColorantFinder } from "../ColorantFinder";
import type { IColorantLinesProps } from "./types";
import { COLORANT_LINES_TEST_IDS as TEST_IDS } from "./constants";

/** The colorants chosen, each with its amount in ml for one can, and the finder to add more (T064). */
export function ColorantLines({ form }: IColorantLinesProps) {
  const text = uiText.bill.tintPicker.custom;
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
            data-testid={TEST_IDS.mlInput}
            aria-label={fillText(text.amountFor, { colorant: item.name })}
            inputMode="decimal"
            value={amountText}
            placeholder={uiText.placeholders.tint.colorantAmount}
            {...invalidFieldProps(form.missing.isAmountMissing(amountText), form.errorId)}
            onChange={(event) => setAmount(item.id, event.target.value)}
          />
          <Button
            data-testid={TEST_IDS.removeButton}
            size="2"
            variant="ghost"
            color="gray"
            aria-label={fillText(text.removeColorant, { colorant: item.name })}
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
