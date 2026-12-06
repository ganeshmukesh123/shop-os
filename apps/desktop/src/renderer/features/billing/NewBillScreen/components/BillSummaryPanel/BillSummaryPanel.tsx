import { Box, Button, Flex, SegmentedControl, Select, Text, TextField } from "@radix-ui/themes";
import { formatRupees, PAYMENT_MODES, type PaymentMode } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { isEmptyForm } from "../../../billForm";
import { RoundOffLine } from "../../../RoundOffLine/RoundOffLine";
import { BILL_DISCOUNT_ERRORS_ID } from "./constants";
import type { IBillSummaryPanelProps } from "./types";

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
            <Select.Trigger aria-labelledby="pay-label" className="shopos-payment-select" />
            <Select.Content>
              {PAYMENT_MODES.map((paymentMode) => (
                <Select.Item key={paymentMode} value={paymentMode}>
                  {uiText.payment[paymentMode]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>
      </Flex>
      <Flex direction="column" gap="2" align="end" minWidth={LAYOUT.formColumnMinWidth}>
        <Text>
          {uiText.bill.total}: <b>{formatRupees(evaluation.linesTotalPaise)}</b>
        </Text>
        <Flex gap="2" align="center">
          <Text size="2" weight="bold">
            {uiText.bill.billDiscount}
          </Text>
          <Box width={LAYOUT.discountFieldWidth}>
            <TextField.Root
              size="3"
              inputMode="decimal"
              aria-label={uiText.bill.billDiscount}
              value={form.draft.billDisc}
              placeholder={uiText.placeholders.bill.discount}
              {...invalidFieldProps(evaluation.isBillDiscountInvalid, BILL_DISCOUNT_ERRORS_ID)}
              onChange={(changeEvent) => onDraftChange({ billDisc: changeEvent.target.value })}
            />
          </Box>
          <SegmentedControl.Root
            size="2"
            value={form.draft.billDiscMode}
            onValueChange={(selectedDiscountMode) =>
              onDraftChange({ billDiscMode: selectedDiscountMode as "rupees" | "percent" })
            }
            aria-label={uiText.bill.billDiscountType}
          >
            <SegmentedControl.Item value="rupees">₹</SegmentedControl.Item>
            <SegmentedControl.Item value="percent">%</SegmentedControl.Item>
          </SegmentedControl.Root>
        </Flex>
        {evaluation.billDiscountPaise > 0 && (
          <Text>-{formatRupees(evaluation.billDiscountPaise)}</Text>
        )}
        <RoundOffLine roundOffPaise={roundedTotal.roundOffPaise} />
        <Text size="7" weight="bold" aria-live="polite">
          {uiText.bill.grandTotal}: {formatRupees(roundedTotal.roundedTotalPaise)}
        </Text>
        {shownErrors.length > 0 && (
          <Flex id={BILL_DISCOUNT_ERRORS_ID} direction="column" gap="2" align="end">
            {shownErrors.map((errorMessage) => (
              <StatusMessage key={errorMessage} role="danger" label={uiText.status.error}>
                {errorMessage}
              </StatusMessage>
            ))}
          </Flex>
        )}
        <Flex gap="3">
          <Button
            size="3"
            variant="soft"
            color="gray"
            disabled={isEmptyForm(form)}
            onClick={onClear}
          >
            {uiText.bill.clear}
          </Button>
          <Button size="4" onClick={onSave} loading={isSaving} disabled={!evaluation.valid}>
            {uiText.bill.save} {uiText.bill.saveShortcut}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
