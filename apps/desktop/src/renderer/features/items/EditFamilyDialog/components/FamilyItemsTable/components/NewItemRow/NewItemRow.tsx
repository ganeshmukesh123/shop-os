import { Badge, Table, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "../../constants";
import type { INewItemRowProps } from "../../types";
import { CellInput } from "../CellInput";
import { HsnCell } from "../HsnCell";
import { NameCell } from "../NameCell";
import { PriceCell } from "../PriceCell";

const TEXT = uiText.editFamily;

/** One new combination, marked "new": a price is needed, opening stock and HSN are optional. */
export function NewItemRow({ row, problemOf, onChange }: INewItemRowProps) {
  const name = { item: row.displayName };
  return (
    <Table.Row data-testid={TEST_IDS.newRow}>
      <Table.Cell>
        <Badge data-testid={TEST_IDS.newBadge} color="green" variant="soft">
          {TEXT.newWord}
        </Badge>
      </Table.Cell>
      <NameCell name={row.displayName} problem={problemOf("row")} />
      <PriceCell
        itemName={row.displayName}
        priceText={row.priceText}
        problem={problemOf("pricePaise")}
        onChange={(priceText) => onChange({ priceText })}
      />
      <Table.Cell>
        <Text as="div" size="1">
          {TEXT.columns.opening}
        </Text>
        <CellInput
          testId={TEST_IDS.openingInput}
          label={fillText(TEXT.openingLabel, name)}
          value={row.openingText}
          placeholder={uiText.placeholders.family.variantOpening}
          problem={problemOf("openingQtyMilli")}
          onChange={(openingText) => onChange({ openingText })}
        />
      </Table.Cell>
      <HsnCell
        itemName={row.displayName}
        hsnText={row.hsnText}
        problem={problemOf("hsnCode")}
        onChange={(hsnText) => onChange({ hsnText })}
      />
    </Table.Row>
  );
}
