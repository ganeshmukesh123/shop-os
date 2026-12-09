import { useState } from "react";
import { Box, Flex, Table, Text, TextField } from "@radix-ui/themes";
import {
  formatQuantity,
  formatRupees,
  ITEM_LIST_MAX_QUERY_LENGTH,
  type ILikelyDuplicate,
  type ItemTile,
} from "@shopos/core";
import { LAYOUT } from "../../../shared/constants/layout";
import { StatusBadge } from "../../../shared/components/StatusBadge/StatusBadge";
import { uiText } from "../../../shared/text/strings";
import { ItemsScreenDialogs } from "./components/ItemsScreenDialogs";
import { ItemsScreenHeader } from "./components/ItemsScreenHeader";
import { ItemTiles } from "./components/ItemTiles";
import { ItemRowActions } from "./components/ItemRowActions";
import { useItemActionHandlers } from "./hooks/useItemActionHandlers";
import { useItemsList } from "./hooks/useItemsList";
import { useItemsScreenDialogs } from "./hooks/useItemsScreenDialogs";
import { toListedItem } from "./listedItems";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

/** The Items screen (spec 021): tiles, the search, the list and its dialogs. */
export function ItemsScreen() {
  const [query, setQuery] = useState("");
  const [chosenTile, setChosenTile] = useState<ItemTile>("allActive");
  const { rows, total, counts, isEmpty, emptyText, reload } = useItemsList({
    tile: chosenTile,
    query,
  });
  const dialogs = useItemsScreenDialogs();
  const handlersFor = useItemActionHandlers(dialogs, reload);
  // A likely duplicate is always an active item, so it is looked for among the active ones
  const openExisting = (duplicate: ILikelyDuplicate) => {
    setChosenTile("allActive");
    setQuery(duplicate.displayName);
  };

  return (
    <Flex direction="column" gap="3">
      <ItemsScreenHeader onAdd={dialogs.openAdd} onChanged={reload} onOpenExisting={openExisting} />
      <ItemTiles counts={counts} chosenTile={chosenTile} onChoose={setChosenTile} />
      <Flex gap="4" align="center" wrap="wrap">
        <Box width={LAYOUT.searchFieldWidth}>
          <TextField.Root
            data-testid={TEST_IDS.searchInput}
            size="3"
            placeholder={uiText.items.search}
            aria-label={uiText.items.search}
            maxLength={ITEM_LIST_MAX_QUERY_LENGTH}
            value={query}
            onChange={(changeEvent) => setQuery(changeEvent.target.value)}
          />
        </Box>
        <Text data-testid={TEST_IDS.countText} size="2" color="gray">
          {total} item{total === 1 ? "" : "s"}
        </Text>
      </Flex>
      <Table.Root variant="surface">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{uiText.items.name}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{uiText.items.unit}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">{uiText.items.price}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">{uiText.items.stock}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{uiText.items.status}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((row) => (
            <Table.Row
              data-testid={TEST_IDS.itemRow}
              key={row.id}
              className={row.isActive ? undefined : "shopos-row-inactive"}
            >
              <Table.RowHeaderCell data-testid={TEST_IDS.nameRowHeader}>
                {row.name}
              </Table.RowHeaderCell>
              <Table.Cell>{row.unit}</Table.Cell>
              <Table.Cell data-testid={TEST_IDS.priceCell} justify="end">
                {formatRupees(row.pricePaise)}
              </Table.Cell>
              <Table.Cell data-testid={TEST_IDS.stockCell} justify="end">
                {formatQuantity(row.stockMilli)}
              </Table.Cell>
              <Table.Cell>
                {row.needsCorrection && (
                  <StatusBadge
                    testId={TEST_IDS.needsCorrectionBadge}
                    role="warning"
                    label={uiText.items.negative}
                  />
                )}{" "}
                {!row.isActive && (
                  <StatusBadge
                    testId={TEST_IDS.inactiveBadge}
                    role="neutral"
                    label={uiText.items.inactive}
                  />
                )}
              </Table.Cell>
              <Table.Cell>
                <ItemRowActions item={toListedItem(row)} {...handlersFor(toListedItem(row))} />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      {isEmpty && (
        <Text data-testid={TEST_IDS.emptyText} color="gray">
          {emptyText}
        </Text>
      )}
      <ItemsScreenDialogs dialogs={dialogs} onChanged={reload} />
    </Flex>
  );
}
