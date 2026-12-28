import { Button, Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useShopTimeZone } from "../../../shared/hooks/useShopTimeZone";
import { uiText } from "../../../shared/text/strings";
import { useRepeatShades } from "./hooks/useRepeatShades";
import { entryText, whenText } from "./repeatPick";
import type { IRepeatShadesProps } from "./types";
import { REPEAT_SHADES_TEST_IDS as TEST_IDS } from "./constants";

/** "Same as last time": the customer's shades, newest first; one tap adds the mix (T065). */
export function RepeatShades({ customerName, onAdd }: IRepeatShadesProps) {
  const text = uiText.bill.repeat;
  const { repeats, error, add } = useRepeatShades(customerName, onAdd);
  const timeZone = useShopTimeZone();
  const isEmpty = repeats.length === 0 && error === null;
  if (isEmpty) return null;
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{text.title}</Text>
      {error && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
      <Flex gap="2" wrap="wrap">
        {repeats.map((repeat) => (
          <Button
            data-testid={TEST_IDS.shadeButton}
            key={`${repeat.shade.id}-${repeat.baseVariant.id}`}
            size="3"
            variant="soft"
            onClick={() => void add(repeat)}
          >
            {entryText(repeat)} ({whenText(repeat, timeZone)})
          </Button>
        ))}
      </Flex>
    </Flex>
  );
}
