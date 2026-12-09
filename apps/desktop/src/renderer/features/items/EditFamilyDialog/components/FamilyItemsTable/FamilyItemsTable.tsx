import { Table } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { IRowProblem } from "../../types";
import { ExistingItemRow } from "./components/ExistingItemRow";
import { NewItemRow } from "./components/NewItemRow";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyItemsTableProps } from "./types";

const COLUMNS = uiText.editFamily.columns;

/** The first problem of one row's field, so each field shows one message at a time. */
const problemsFor =
  (problems: readonly IRowProblem[], rowKey: string) =>
  (field: string): string | undefined =>
    problems.find((problem) => problem.rowKey === rowKey && problem.field === field)?.message;

/**
 * The family's items and the new ones (spec 021 FR-013, FR-016): tick, item, price, stock (or
 * opening stock for a new item) and HSN.
 */
export function FamilyItemsTable({
  form,
  problems,
  onItemChange,
  onNewRowChange,
}: IFamilyItemsTableProps) {
  return (
    <Table.Root data-testid={TEST_IDS.table} variant="surface" size="1">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{COLUMNS.active}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{COLUMNS.item}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{COLUMNS.price}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{COLUMNS.stock}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{COLUMNS.hsn}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {form.items.map((item) => (
          <ExistingItemRow
            key={item.variantId}
            item={item}
            problemOf={problemsFor(problems, item.variantId)}
            onChange={(change) => onItemChange(item.variantId, change)}
          />
        ))}
        {form.newRows.map((row) => (
          <NewItemRow
            key={row.axisSignature}
            row={row}
            problemOf={problemsFor(problems, row.axisSignature)}
            onChange={(change) => onNewRowChange(row.axisSignature, change)}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
