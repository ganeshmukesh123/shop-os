import { Table } from "@radix-ui/themes";
import { moveFocusInGrid } from "../../../../../../../../../shared/grid/moveFocusInGrid";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { FamilyGridHeader } from "../FamilyGridHeader";
import { FamilyGridSlot } from "../FamilyGridSlot";
import type { IFamilyGridTableProps } from "./types";

/**
 * One tab of a family: attribute 1 down the side, named in the corner ("Base paint"), attribute 2
 * across (research D6, D15; design board 2).
 */
export function FamilyGridTable({ tab, rowAxisTitle, ...slotProps }: IFamilyGridTableProps) {
  return (
    <Table.Root size="1" variant="ghost" className="shopos-family-grid" onKeyDown={moveFocusInGrid}>
      <FamilyGridHeader rowAxisTitle={rowAxisTitle} columnValues={tab.columnValues} />
      <Table.Body>
        {tab.rowValues.map((rowValue, rowIndex) => (
          <Table.Row key={rowValue}>
            <Table.RowHeaderCell data-testid={TEST_IDS.rowHeader}>{rowValue}</Table.RowHeaderCell>
            {tab.cells[rowIndex]!.map((cell, columnIndex) => (
              <Table.Cell key={tab.columnValues[columnIndex]} justify="end">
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
