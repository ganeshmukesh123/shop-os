import { forwardRef, useId } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  SegmentedControl,
  Table,
  Text,
  TextField,
} from "@radix-ui/themes";
import {
  formatRupees,
  type DraftLineField,
  type IDraftLine,
  type IDraftLineResult,
} from "@shopos/core";
import { LAYOUT } from "../../../shared/constants/layout";
import { StatusMessage } from "../../../shared/components/StatusMessage/StatusMessage";
import { invalidFieldProps } from "../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../shared/text/strings";
import { LineGuardBadge } from "../LineGuardBadge";
import { LineUnitCell } from "./components/LineUnitCell";
import { BILL_LINE_ROW_TEST_IDS as TEST_IDS } from "./constants";

interface IProps {
  line: IDraftLine;
  result: IDraftLineResult;
  onChange: (patch: Partial<IDraftLine>) => void;
  onRemove: () => void;
  onEnterQty: () => void;
  onSelectLine?: () => void;
}

/** One editable bill line. Errors are shown as text under the row, never by colour alone. */
export const BillLineRow = forwardRef<HTMLInputElement, IProps>(function BillLineRow(
  { line, result, onChange, onRemove, onEnterQty, onSelectLine },
  qtyRef,
) {
  const errorId = useId();
  const marksOf = (field: DraftLineField) =>
    invalidFieldProps(result.errorField === field, errorId);
  const handleSwitchBatch = () => {
    const batches = line.batches ?? [];
    if (batches.length <= 1) return;
    const currentIndex = batches.findIndex((batch) => batch.id === line.batchId);
    const nextBatch = batches[(currentIndex + 1) % batches.length]!;
    onChange({ batchId: nextBatch.id });
  };
  return (
    <>
      <Table.Row align="center" onFocus={onSelectLine} onClick={onSelectLine}>
        <Table.RowHeaderCell data-testid={TEST_IDS.nameCell}>
          {line.name}
          {line.tintLabel && (
            <Text data-testid={TEST_IDS.tintText} as="div" size="2" color="gray">
              {line.tintLabel}
            </Text>
          )}
          <LineUnitCell line={line} result={result} onChange={onChange} />
          <LineGuardBadge line={line} onSwitchBatch={handleSwitchBatch} />
        </Table.RowHeaderCell>
        <Table.Cell width={LAYOUT.quantityColumnWidth}>
          <TextField.Root
            data-testid={TEST_IDS.qtyInput}
            ref={qtyRef}
            size="3"
            inputMode="decimal"
            aria-label={`${uiText.bill.qty} ${line.name}`}
            value={line.qty}
            placeholder={uiText.placeholders.bill.qty}
            {...marksOf("qty")}
            onFocus={(focusEvent) => focusEvent.target.select()}
            onChange={(changeEvent) => onChange({ qty: changeEvent.target.value })}
            onKeyDown={(keyboardEvent) => keyboardEvent.key === "Enter" && onEnterQty()}
          />
        </Table.Cell>
        <Table.Cell width={LAYOUT.rateColumnWidth}>
          <Flex direction="column" gap="1">
            <TextField.Root
              data-testid={TEST_IDS.rateInput}
              size="3"
              inputMode="decimal"
              aria-label={`${uiText.bill.rate} ${line.name}`}
              value={line.rate}
              placeholder={uiText.placeholders.bill.rate}
              {...marksOf("rate")}
              onFocus={(focusEvent) => focusEvent.target.select()}
              onChange={(changeEvent) =>
                onChange({
                  rate: changeEvent.target.value,
                  isManualPrice: true,
                  priceSource: "manual",
                })
              }
            />
            {line.isManualPrice && (
              <Badge data-testid={TEST_IDS.manualPriceBadge} color="amber" variant="soft" size="1">
                {uiText.advancedBilling.toolbar.manualPriceBadge}
              </Badge>
            )}
          </Flex>
        </Table.Cell>
        <Table.Cell width={LAYOUT.discountColumnWidth}>
          <Flex gap="2" align="center">
            <Box width={LAYOUT.lineDiscountFieldWidth}>
              <TextField.Root
                data-testid={TEST_IDS.discountInput}
                size="3"
                inputMode="decimal"
                aria-label={`${uiText.bill.discount} ${line.name}`}
                value={line.disc}
                placeholder={uiText.placeholders.bill.discount}
                {...marksOf("discount")}
                onChange={(changeEvent) => onChange({ disc: changeEvent.target.value })}
              />
            </Box>
            <SegmentedControl.Root
              size="2"
              value={line.discMode}
              onValueChange={(selectedDiscountMode) =>
                onChange({ discMode: selectedDiscountMode as "rupees" | "percent" })
              }
              aria-label="Discount type"
            >
              <SegmentedControl.Item value="rupees">₹</SegmentedControl.Item>
              <SegmentedControl.Item data-testid={TEST_IDS.percentDiscountOption} value="percent">
                %
              </SegmentedControl.Item>
            </SegmentedControl.Root>
          </Flex>
        </Table.Cell>
        <Table.Cell justify="end" width={LAYOUT.amountColumnWidth}>
          <Text data-testid={TEST_IDS.amountText} weight="bold">
            {result.amountPaise === null ? "–" : formatRupees(result.amountPaise)}
          </Text>
        </Table.Cell>
        <Table.Cell width={LAYOUT.actionColumnWidth}>
          <Button
            data-testid={TEST_IDS.removeButton}
            size="2"
            variant="soft"
            color="gray"
            onClick={onRemove}
            aria-label={`${uiText.bill.remove} ${line.name}`}
          >
            {uiText.bill.remove}
          </Button>
        </Table.Cell>
      </Table.Row>
      {result.error && (
        <Table.Row>
          <Table.Cell colSpan={6}>
            <StatusMessage
              id={errorId}
              testId={TEST_IDS.errorMessage}
              role="danger"
              label={uiText.status.error}
            >
              {line.name}: {result.error}
            </StatusMessage>
          </Table.Cell>
        </Table.Row>
      )}
    </>
  );
});
