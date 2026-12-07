import { useState } from "react";
import { Box, Button, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import { LAYOUT } from "../../../shared/constants/layout";
import { StatusBadge } from "../../../shared/components/StatusBadge/StatusBadge";
import {
  formatQuantity,
  formatRupees,
  ITEM_LIST_MAX_QUERY_LENGTH,
  type IItem,
  type ILikelyDuplicate,
  type ItemTile,
} from "@shopos/core";
import { AdjustStockDialog } from "../AdjustStockDialog";
import { useToast } from "../../../shared/components/Toast";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { call, messageOf } from "../../../shared/api/api";
import { useItemCounts } from "../hooks/useItemCounts";
import { useItemRows } from "../hooks/useItemRows";
import { ItemForm } from "../ItemForm";
import { ItemRowActions } from "./components/ItemRowActions";
import { ItemsMoreMenu } from "./components/ItemsMoreMenu";
import { ItemRowDialog, type IItemRowDialog } from "./components/ItemRowDialog";
import { ItemTiles } from "./components/ItemTiles";
import { listedItems } from "./listedItems";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

export function ItemsScreen() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [chosenTile, setChosenTile] = useState<ItemTile>("allActive");
  const itemRows = useItemRows({ tile: chosenTile, query });
  const { counts, reload: reloadCounts } = useItemCounts();
  const items = listedItems(itemRows.rows);
  const { total, loading } = itemRows;
  const emptyText = query ? uiText.itemList.noMatch : uiText.itemList.emptyByTile[chosenTile];
  // Every change on this screen can move a count, so the tiles reload with the list (FR-003)
  const reload = () => {
    itemRows.reload();
    reloadCounts();
  };
  const [form, setForm] = useState<{ item?: IItem } | null>(null);
  const [adjusting, setAdjusting] = useState<IItem | null>(null);
  const [rowDialog, setRowDialog] = useState<IItemRowDialog | null>(null);

  // A likely duplicate is always an active item, so it is looked for among the active ones
  const openExisting = (duplicate: ILikelyDuplicate) => {
    setChosenTile("allActive");
    setQuery(duplicate.displayName);
  };

  async function toggleActive(it: IItem) {
    try {
      await call("items.update", { id: it.id, active: !it.active });
      reload();
    } catch (caughtError) {
      toast("error", messageOf(caughtError));
    }
  }

  return (
    <Flex direction="column" gap="3">
      <Flex justify="between" align="center">
        <Heading data-testid={TEST_IDS.titleHeading} size="6">
          {uiText.items.title}
        </Heading>
        <Flex gap="3">
          <ItemsMoreMenu
            onImported={() => reload()}
            onReversed={() => reload()}
            onFamilySaved={() => reload()}
            onOpenExisting={openExisting}
          />
          <Button data-testid={TEST_IDS.addButton} size="3" onClick={() => setForm({})}>
            {uiText.items.add}
          </Button>
        </Flex>
      </Flex>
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
          {items.map((it) => (
            <Table.Row
              data-testid={TEST_IDS.itemRow}
              key={it.id}
              className={it.active ? undefined : "shopos-row-inactive"}
            >
              <Table.RowHeaderCell data-testid={TEST_IDS.nameRowHeader}>
                {it.name}
              </Table.RowHeaderCell>
              <Table.Cell>{it.unit}</Table.Cell>
              <Table.Cell data-testid={TEST_IDS.priceCell} justify="end">
                {formatRupees(it.pricePaise)}
              </Table.Cell>
              <Table.Cell data-testid={TEST_IDS.stockCell} justify="end">
                {formatQuantity(it.stockMilli)}
              </Table.Cell>
              <Table.Cell>
                {it.needsCorrection && (
                  <StatusBadge
                    testId={TEST_IDS.needsCorrectionBadge}
                    role="warning"
                    label={uiText.items.negative}
                  />
                )}{" "}
                {!it.active && (
                  <StatusBadge
                    testId={TEST_IDS.inactiveBadge}
                    role="neutral"
                    label={uiText.items.inactive}
                  />
                )}
              </Table.Cell>
              <Table.Cell>
                <ItemRowActions
                  item={it}
                  onEdit={() => setForm({ item: it })}
                  onAdjust={() => setAdjusting(it)}
                  onUnits={() => setRowDialog({ kind: "units", item: it })}
                  onMerge={() => setRowDialog({ kind: "merge", item: it })}
                  onNames={() => setRowDialog({ kind: "names", item: it })}
                  onHistory={() => setRowDialog({ kind: "history", item: it })}
                  onAddVariants={() => setRowDialog({ kind: "addVariants", item: it })}
                  onToggleActive={() => void toggleActive(it)}
                />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      {!loading && items.length === 0 && (
        <Text data-testid={TEST_IDS.emptyText} color="gray">
          {emptyText}
        </Text>
      )}
      {form && (
        <ItemForm
          item={form.item}
          onClose={() => setForm(null)}
          onDone={() => {
            setForm(null);
            reload();
          }}
        />
      )}
      {rowDialog && (
        <ItemRowDialog
          dialog={rowDialog}
          onClose={() => setRowDialog(null)}
          onMerged={(survivor) => {
            setRowDialog(null);
            toast("success", uiText.merge.merged.replace("{survivor}", survivor.name));
            reload();
          }}
          onVariantsAdded={(variants, savedFrom) => {
            // A save that returns late closes only its own dialog, never one opened since
            setRowDialog((current) => (current === savedFrom ? null : current));
            toast("success", fillText(uiText.family.addVariants.saved, { count: variants.length }));
            reload();
          }}
        />
      )}
      {adjusting && (
        <AdjustStockDialog
          item={adjusting}
          onClose={() => setAdjusting(null)}
          onDone={() => {
            setAdjusting(null);
            reload();
          }}
        />
      )}
    </Flex>
  );
}
