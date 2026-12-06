import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { CUSTOM_SHADE_ERROR_ID } from "../../constants";
import { missingShadeFields } from "../../hooks/useCustomShade";
import { LabelledField } from "../LabelledField";
import type { IColorantFinderProps } from "./types";

/** Type a colorant's name and add it to the shade (T064). */
export function ColorantFinder({ form }: IColorantFinderProps) {
  const text = uiText.bill.tintPicker.custom;
  const { isColorantMissing } = missingShadeFields(form.draft, form.error);
  const unused = form.search.matches.filter(
    (match) => !form.draft.colorants.some((colorant) => colorant.item.id === match.id),
  );
  return (
    <Flex direction="column" gap="2">
      <LabelledField
        label={text.findColorant}
        value={form.search.query}
        placeholder={uiText.placeholders.tint.colorant}
        onChange={form.search.setQuery}
        errorId={isColorantMissing ? CUSTOM_SHADE_ERROR_ID : undefined}
      />
      {form.search.error && (
        <StatusMessage role="danger" label={uiText.bill.tintPicker.errorLabel}>
          {form.search.error}
        </StatusMessage>
      )}
      <Flex gap="2" wrap="wrap">
        {unused.map((match) => (
          <Button
            key={match.id}
            size="2"
            variant="soft"
            aria-label={`${text.addColorant}: ${match.name}`}
            onClick={() => form.addColorant(match)}
          >
            {`${text.addColorant} ${match.name}`}
          </Button>
        ))}
      </Flex>
    </Flex>
  );
}
