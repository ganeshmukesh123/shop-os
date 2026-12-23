import { Table } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { IRowProblem } from "../../types";
import { ExistingItemRow } from "./components/ExistingItemRow";
import { NewItemRow } from "./components/NewItemRow";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyItemsTableProps, ProblemOf, RowProblemField } from "./types";

const COLUMNS = uiText.editFamily.columns;

/** Unrecognised refusal fields still belong beside the affected item's name. */
function problemsFor(
  problems: readonly IRowProblem[],
  rowKey: string,
  special: RowProblemField,
): ProblemOf {
  const fields: readonly string[] = ["pricePaise", "hsnCode", special];
  const rowProblems = problems.filter((problem) => problem.rowKey === rowKey);
  return (field) => {
    if (field === "row")
      return (
        rowProblems
          .filter((problem) => !fields.includes(problem.field))
          .map((problem) => problem.message)
          .join(" ") || undefined
      );
    return rowProblems.find((problem) => problem.field === field)?.message;
  };
}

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
            problemOf={problemsFor(problems, item.variantId, "isActive")}
            onChange={(change) => onItemChange(item.variantId, change)}
          />
        ))}
        {form.newRows.map((row) => (
          <NewItemRow
            key={row.axisSignature}
            row={row}
            problemOf={problemsFor(problems, row.axisSignature, "openingQtyMilli")}
            onChange={(change) => onNewRowChange(row.axisSignature, change)}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
