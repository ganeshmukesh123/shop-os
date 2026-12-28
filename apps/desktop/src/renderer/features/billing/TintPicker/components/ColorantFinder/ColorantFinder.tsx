import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { LabelledField } from "../LabelledField";
import type { IColorantFinderProps } from "./types";
import { COLORANT_FINDER_TEST_IDS as TEST_IDS } from "./constants";

/** Type a colorant's name and add it to the shade (T064). */
export function ColorantFinder({ form }: IColorantFinderProps) {
  const text = uiText.bill.tintPicker.custom;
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
        errorId={form.missing.isColorantMissing ? form.errorId : undefined}
      />
      {form.search.error && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={uiText.bill.tintPicker.errorLabel}
        >
          {form.search.error}
        </StatusMessage>
      )}
      <Flex gap="2" wrap="wrap">
        {unused.map((match) => (
          <Button
            data-testid={TEST_IDS.addColorantButton}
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
