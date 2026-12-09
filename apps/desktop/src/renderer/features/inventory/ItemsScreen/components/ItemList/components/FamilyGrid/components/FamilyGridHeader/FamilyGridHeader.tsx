import { Table } from "@radix-ui/themes";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import type { IFamilyGridHeaderProps } from "./types";

/** The grid's top row: the side attribute's name in the corner, then each column's value. */
export function FamilyGridHeader({ rowAxisTitle, columnValues }: IFamilyGridHeaderProps) {
  return (
    <Table.Header>
      <Table.Row>
        <Table.ColumnHeaderCell data-testid={TEST_IDS.cornerHeader}>
          {rowAxisTitle}
        </Table.ColumnHeaderCell>
        {columnValues.map((columnValue) => (
          <Table.ColumnHeaderCell
            data-testid={TEST_IDS.columnHeader}
            key={columnValue}
            justify="end"
          >
            {columnValue}
          </Table.ColumnHeaderCell>
        ))}
      </Table.Row>
    </Table.Header>
  );
}
