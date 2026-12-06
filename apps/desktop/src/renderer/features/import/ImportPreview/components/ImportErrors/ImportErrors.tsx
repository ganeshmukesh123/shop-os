import { Table, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { IImportErrorsProps } from "./types";
import { IMPORT_ERRORS_TEST_IDS as TEST_IDS } from "./constants";

/** Every problem in the file with its row and column (spec 002 T080). */
export function ImportErrors({ errors }: IImportErrorsProps) {
  const text = uiText.importFile;
  if (errors.length === 0) return null;
  return (
    <>
      <Text weight="bold">{text.errorsTitle}</Text>
      <Table.Root size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{text.row}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{text.column}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{text.problem}</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {errors.map((error) => (
            <Table.Row key={`${error.row}-${error.column}`}>
              <Table.RowHeaderCell data-testid={TEST_IDS.rowNumberCell}>
                {String(error.row)}
              </Table.RowHeaderCell>
              <Table.Cell data-testid={TEST_IDS.columnCell}>{error.column}</Table.Cell>
              <Table.Cell data-testid={TEST_IDS.messageCell}>{error.message}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </>
  );
}
