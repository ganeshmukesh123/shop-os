import { useId } from "react";
import { Box, Button, Flex, SegmentedControl, Select, Text, TextField } from "@radix-ui/themes";
import { formatRupees, PAYMENT_MODES, type PaymentMode } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { isEmptyForm } from "../../../billForm";
import { RoundOffLine } from "../../../RoundOffLine/RoundOffLine";
import { CreditPartyPicker } from "./CreditPartyPicker";
import type { IBillSummaryPanelProps } from "./types";
import { BILL_SUMMARY_PANEL_TEST_IDS as TEST_IDS } from "./constants";

/** Customer, payment, discount, the totals, and the Clear and Save buttons. */
export function BillSummaryPanel({
  form,
  evaluation,
  roundedTotal,
  isSaving,
  onFormChange,
  onDraftChange,
  onClear,
  onSave,
}: IBillSummaryPanelProps) {
  const discountErrorId = useId();
  const shownErrors = evaluation.errors.filter(
    (errorMessage) => !errorMessage.startsWith("Fix") && !errorMessage.startsWith("Add"),
  );
  return (
    <Flex gap="4" wrap="wrap" align="start">
      <Flex direction="column" gap="3" flexGrow="1" minWidth={LAYOUT.formColumnMinWidth}>
        <label>
          <Text as="div" size="2" weight="bold" mb="1">
            {uiText.bill.customerName}
          </Text>
          <TextField.Root
            data-testid={TEST_IDS.customerNameInput}
            size="3"
            maxLength={80}
            value={form.customerName}
            placeholder={uiText.placeholders.bill.customer}
            onChange={(changeEvent) => onFormChange({ customerName: changeEvent.target.value })}
          />
        </label>
        <div>
          <Text as="div" size="2" weight="bold" mb="1" id="pay-label">
            {uiText.bill.payment}
          </Text>
          <Select.Root
            value={form.paymentMode}
            onValueChange={(selectedPaymentMode) =>
              onFormChange({ paymentMode: selectedPaymentMode as PaymentMode })
            }
          >
            <Select.Trigger
              data-testid={TEST_IDS.paymentSelect}
              aria-labelledby="pay-label"
              className="shopos-payment-select"
            />
            <Select.Content>
              {PAYMENT_MODES.map((paymentMode) => (
                <Select.Item
                  data-testid={TEST_IDS.paymentOption}
                  key={paymentMode}
                  value={paymentMode}
                >
                  {uiText.payment[paymentMode]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>
        {form.paymentMode === "credit" && (
          <CreditPartyPicker
            partyId={form.partyId}
            partyName={form.partyName}
            grandTotalPaise={roundedTotal.roundedTotalPaise}
            onSelect={(selected) =>
              onFormChange({
                partyId: selected?.id ?? null,
                partyName: selected?.name ?? "",
                customerName: selected ? selected.name : form.customerName,
              })
            }
          />
        )}
      </Flex>
      <Flex direction="column" gap="2" align="end" minWidth={LAYOUT.formColumnMinWidth}>
        <Text data-testid={TEST_IDS.linesTotalText}>
          {uiText.bill.total}:{" "}
          <b data-testid={TEST_IDS.linesTotalAmount}>{formatRupees(evaluation.linesTotalPaise)}</b>
        </Text>
        <Flex gap="2" align="center">
          <Text size="2" weight="bold">
            {uiText.bill.billDiscount}
          </Text>
          <Box width={LAYOUT.discountFieldWidth}>
            <TextField.Root
              data-testid={TEST_IDS.billDiscountInput}
              size="3"
              inputMode="decimal"
              aria-label={uiText.bill.billDiscount}
              value={form.draft.billDisc}
              placeholder={uiText.placeholders.bill.discount}
              {...invalidFieldProps(evaluation.billDiscountError !== null, discountErrorId)}
              onChange={(changeEvent) => onDraftChange({ billDisc: changeEvent.target.value })}
            />
          </Box>
          <SegmentedControl.Root
            data-testid={TEST_IDS.billDiscountModeGroup}
            size="2"
            value={form.draft.billDiscMode}
            onValueChange={(selectedDiscountMode) =>
              onDraftChange({ billDiscMode: selectedDiscountMode as "rupees" | "percent" })
            }
            aria-label={uiText.bill.billDiscountType}
          >
            <SegmentedControl.Item value="rupees">₹</SegmentedControl.Item>
            <SegmentedControl.Item data-testid={TEST_IDS.percentDiscountOption} value="percent">
              %
            </SegmentedControl.Item>
          </SegmentedControl.Root>
        </Flex>
        {evaluation.billDiscountPaise > 0 && (
          <Text data-testid={TEST_IDS.billDiscountText}>
            -{formatRupees(evaluation.billDiscountPaise)}
          </Text>
        )}
        <RoundOffLine roundOffPaise={roundedTotal.roundOffPaise} />
        <Text data-testid={TEST_IDS.grandTotalText} size="7" weight="bold" aria-live="polite">
          {uiText.bill.grandTotal}: {formatRupees(roundedTotal.roundedTotalPaise)}
        </Text>
        {shownErrors.map((errorMessage) => (
          <StatusMessage
            id={errorMessage === evaluation.billDiscountError ? discountErrorId : undefined}
            testId={TEST_IDS.errorMessage}
            key={errorMessage}
            role="danger"
            label={uiText.status.error}
          >
            {errorMessage}
          </StatusMessage>
        ))}
        <Flex gap="3">
          <Button
            data-testid={TEST_IDS.clearButton}
            size="3"
            variant="soft"
            color="gray"
            disabled={isEmptyForm(form)}
            onClick={onClear}
          >
            {uiText.bill.clear}
          </Button>
          <Button
            data-testid={TEST_IDS.saveButton}
            size="4"
            onClick={onSave}
            loading={isSaving}
            disabled={
              !evaluation.valid || form.draft.lines.some((line) => line.guard === "above_mrp")
            }
          >
            {uiText.bill.save} {uiText.bill.saveShortcut}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
