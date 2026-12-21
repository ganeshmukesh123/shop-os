import { Table, VisuallyHidden } from "@radix-ui/themes";
import { moveFocusInGrid } from "../../../../../../../../../shared/grid/moveFocusInGrid";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { FamilyGridSlot } from "../FamilyGridSlot";
import type { IFamilyGridTableProps } from "./types";

/** One tab of a family: attribute 1 down the side, attribute 2 across (research D6, D15). */
export function FamilyGridTable({ tab, rowAxisTitle, ...slotProps }: IFamilyGridTableProps) {
  return (
    <Table.Root size="1" variant="ghost" onKeyDown={moveFocusInGrid}>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>
            <VisuallyHidden>{rowAxisTitle}</VisuallyHidden>
          </Table.ColumnHeaderCell>
          {tab.columnValues.map((columnValue) => (
            <Table.ColumnHeaderCell data-testid={TEST_IDS.columnHeader} key={columnValue}>
              {columnValue}
            </Table.ColumnHeaderCell>
          ))}
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {tab.rowValues.map((rowValue, rowIndex) => (
          <Table.Row key={rowValue}>
            <Table.RowHeaderCell data-testid={TEST_IDS.rowHeader}>{rowValue}</Table.RowHeaderCell>
            {tab.cells[rowIndex]!.map((cell, columnIndex) => (
              <Table.Cell key={tab.columnValues[columnIndex]}>
                <FamilyGridSlot
                  {...slotProps}
                  cell={cell}
                  place={`${rowValue} ${tab.columnValues[columnIndex]}`.trim()}
                  row={rowIndex}
                  column={columnIndex}
                />
              </Table.Cell>
            ))}
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
