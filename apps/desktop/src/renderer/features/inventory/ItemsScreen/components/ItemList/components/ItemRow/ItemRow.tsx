import { Flex, Table, Text } from "@radix-ui/themes";
import { formatPaiseNoSymbol, formatQuantity } from "@shopos/core";
import { ItemRowDetail } from "./ItemRowDetail";
import { ITEM_ROW_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemRowProps } from "./types";

/**
 * One item in two lines (spec 021 FR-005): its name; then its code, its unit and, when they apply,
 * the words for stock below zero or inactive. Price and stock sit in their own columns.
 */
export function ItemRow({ row, actions }: IItemRowProps) {
  const isBelowZero = row.stockMilli < 0;
  const isInactive = row.isActive === false;
  return (
    <Table.Row
      data-testid={TEST_IDS.row}
      className={isInactive ? "shopos-row-inactive" : undefined}
    >
      <Table.RowHeaderCell>
        <Flex direction="column">
          <Text data-testid={TEST_IDS.nameText} size="2" weight="medium" trim="start">
            {row.name}
          </Text>
          <ItemRowDetail row={row} />
        </Flex>
      </Table.RowHeaderCell>
      <Table.Cell justify="end">
        <Text data-testid={TEST_IDS.priceText} size="2">
          {formatPaiseNoSymbol(row.pricePaise)}
        </Text>
      </Table.Cell>
      <Table.Cell justify="end">
        <Text
          data-testid={TEST_IDS.stockText}
          size="2"
          color={isBelowZero ? "orange" : undefined}
          weight={isBelowZero ? "medium" : undefined}
        >
          {`${formatQuantity(row.stockMilli)} ${row.unit}`}
        </Text>
      </Table.Cell>
      <Table.Cell justify="end">{actions}</Table.Cell>
    </Table.Row>
  );
}
