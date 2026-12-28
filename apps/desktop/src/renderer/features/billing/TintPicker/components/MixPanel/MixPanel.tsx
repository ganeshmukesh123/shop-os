import { Button, Flex, Text } from "@radix-ui/themes";
import { formatQuantity } from "@shopos/core";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { amountText, priceText } from "../../tintPick";
import type { IMixPanelProps } from "./types";
import { MIX_PANEL_TEST_IDS as TEST_IDS } from "./constants";

/** The colorants for one can, large enough for the tinter to read, the price and Add (T064). */
export function MixPanel({ resolved, onAdd }: IMixPanelProps) {
  const text = uiText.bill.tintPicker;
  return (
    <Flex direction="column" gap="3">
      <Text weight="bold">{text.mix}</Text>
      {resolved.lines.map((line) => (
        <Flex key={line.colorantVariantId} justify="between" align="baseline">
          <Text
            data-testid={TEST_IDS.colorantText}
            size="6"
            weight="bold"
          >{`${line.name} ${amountText(line.qtyMilli)}`}</Text>
          <Text size="2" color="gray">
            {fillText(text.inStock, { stock: formatQuantity(line.stockMilli) })}
          </Text>
        </Flex>
      ))}
      <Text data-testid={TEST_IDS.priceText} size="4">
        {priceText(resolved)}
      </Text>
      <Flex justify="end">
        <Button data-testid={TEST_IDS.addToBillButton} size="3" onClick={onAdd}>
          {text.add}
        </Button>
      </Flex>
    </Flex>
  );
}
