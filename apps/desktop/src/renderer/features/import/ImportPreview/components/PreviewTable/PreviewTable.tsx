import { Button, Checkbox, Flex, Table, Text } from "@radix-ui/themes";
import type { IImportPreviewRow, ImportPreviewRowResult } from "@shopos/core";
import { StatusBadge } from "../../../../../shared/components/StatusBadge";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import type { StatusRole } from "../../../../../shared/components/status.types";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { PREVIEW_PAGE_SIZE } from "../../hooks/usePreviewSelection";
import { PREVIEW_TABLE_TEST_IDS as TEST_IDS } from "./constants";
import type { IPreviewTableProps } from "./types";

const STATUS_ROLE: Record<ImportPreviewRowResult, StatusRole> = {
  new: "success",
  new_version: "neutral",
  possible_duplicate: "warning",
  unchanged: "neutral",
};

function SelectionButtons(props: { onSelectAll: () => void; onClearAll: () => void }) {
  const text = uiText.importFile;
  return (
    <Flex gap="2">
      <Button
        data-testid={TEST_IDS.selectAllButton}
        type="button"
        size="1"
        variant="soft"
        onClick={props.onSelectAll}
      >
        {text.selectAll}
      </Button>
      <Button
        data-testid={TEST_IDS.clearAllButton}
        type="button"
        size="1"
        variant="soft"
        color="gray"
        onClick={props.onClearAll}
      >
        {text.clearAll}
      </Button>
    </Flex>
  );
}

function PageButtons(props: {
  pageOffset: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPageChange: (nextOffset: number) => void;
}) {
  const text = uiText.importFile;
  return (
    <>
      <Button
        data-testid={TEST_IDS.prevPageButton}
        type="button"
        size="1"
        variant="soft"
        disabled={!props.hasPrev}
        onClick={() => props.onPageChange(Math.max(0, props.pageOffset - PREVIEW_PAGE_SIZE))}
      >
        {text.previousPage}
      </Button>
      <Button
        data-testid={TEST_IDS.nextPageButton}
        type="button"
        size="1"
        variant="soft"
        disabled={!props.hasNext}
        onClick={() => props.onPageChange(props.pageOffset + PREVIEW_PAGE_SIZE)}
      >
        {text.nextPage}
      </Button>
    </>
  );
}

function PageControls(props: {
  rowsTotal: number;
  pageOffset: number;
  pageCount: number;
  onPageChange: (nextOffset: number) => void;
}) {
  const from = props.rowsTotal === 0 ? 0 : props.pageOffset + 1;
  const to = Math.min(props.rowsTotal, props.pageOffset + props.pageCount);
  return (
    <Flex gap="2" align="center">
      <Text data-testid={TEST_IDS.pageSummaryText} size="2" color="gray">
        {fillText(uiText.importFile.pageSummary, { from, to, total: props.rowsTotal })}
      </Text>
      {props.rowsTotal > PREVIEW_PAGE_SIZE && (
        <PageButtons
          pageOffset={props.pageOffset}
          hasPrev={props.pageOffset > 0}
          hasNext={props.pageOffset + PREVIEW_PAGE_SIZE < props.rowsTotal}
          onPageChange={props.onPageChange}
        />
      )}
    </Flex>
  );
}

function PreviewRow(props: {
  row: IImportPreviewRow;
  isChecked: boolean;
  onToggle: (row: IImportPreviewRow) => void;
}) {
  const { row } = props;
  return (
    <Table.Row>
      <Table.Cell>
        <Checkbox
          data-testid={TEST_IDS.rowCheckbox}
          aria-label={`Select row ${row.rowNumber} ${row.label}`}
          checked={props.isChecked}
          disabled={!row.isSelectable}
          onCheckedChange={() => props.onToggle(row)}
        />
      </Table.Cell>
      <Table.Cell>{row.rowNumber}</Table.Cell>
      <Table.RowHeaderCell>{row.label}</Table.RowHeaderCell>
      <Table.Cell>
        <StatusBadge
          testId={TEST_IDS.statusBadge}
          role={STATUS_ROLE[row.result]}
          label={uiText.importFile.rowStatus[row.result]}
        />
      </Table.Cell>
    </Table.Row>
  );
}

function PreviewRowsTable(props: {
  rows: readonly IImportPreviewRow[];
  isRowChecked: (row: IImportPreviewRow) => boolean;
  onToggleRow: (row: IImportPreviewRow) => void;
}) {
  const text = uiText.importFile;
  return (
    <Table.Root size="1" variant="surface">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell />
          <Table.ColumnHeaderCell>{text.row}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{uiText.bill.item}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{uiText.bills.status}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {props.rows.map((row) => (
          <PreviewRow
            key={row.key}
            row={row}
            isChecked={props.isRowChecked(row)}
            onToggle={props.onToggleRow}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}

/** Selectable, paged table of previewed import rows with per-row status badges (spec 020 US6). */
export function PreviewTable(props: IPreviewTableProps) {
  const text = uiText.importFile;
  const reopenAction =
    props.isPreviewExpired && props.onReopenFile
      ? { label: text.reopenFile, onClick: props.onReopenFile, testId: TEST_IDS.reopenFileButton }
      : undefined;
  return (
    <Flex data-testid={TEST_IDS.root} direction="column" gap="2">
      <Flex justify="between" align="center" gap="2" wrap="wrap">
        <SelectionButtons onSelectAll={props.onSelectAll} onClearAll={props.onClearAll} />
        <PageControls
          rowsTotal={props.rowsTotal}
          pageOffset={props.pageOffset}
          pageCount={props.rows.length}
          onPageChange={props.onPageChange}
        />
      </Flex>
      {props.pageError && (
        <StatusMessage
          testId={TEST_IDS.pageErrorMessage}
          role="danger"
          label={text.errorLabel}
          action={reopenAction}
        >
          {props.pageError}
        </StatusMessage>
      )}
      <PreviewRowsTable
        rows={props.rows}
        isRowChecked={props.isRowChecked}
        onToggleRow={props.onToggleRow}
      />
    </Flex>
  );
}
