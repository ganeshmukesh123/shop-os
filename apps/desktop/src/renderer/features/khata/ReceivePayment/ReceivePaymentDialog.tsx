import { useEffect, useMemo, useState } from "react";
import { Button, Card, Checkbox, Dialog, Flex, Select, Text, TextField } from "@radix-ui/themes";
import {
  allocateOldestFirst,
  formatRupees,
  parseRupees,
  type IAgedItem,
  type IPaymentRecord,
  type PaymentReceiptMode,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { RECEIVE_PAYMENT_TEST_IDS as TEST_IDS } from "./constants";

const PAYMENT_MODES: readonly PaymentReceiptMode[] = ["cash", "upi", "cheque", "bank_transfer"];

function makeClientPaymentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface IReceivePaymentDialogProps {
  open: boolean;
  partyId: string;
  partyName: string;
  openBills: readonly IAgedItem[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function ReceivePaymentDialog({
  open,
  partyId,
  partyName,
  openBills,
  onOpenChange,
  onSaved,
}: IReceivePaymentDialogProps) {
  const labels = uiText.khata.payments;
  const placeholders = uiText.khata.placeholders;
  const toast = useToast();

  const [mode, setMode] = useState<PaymentReceiptMode>("cash");
  const [amountInput, setAmountInput] = useState("");
  const [reference, setReference] = useState("");
  const [chequeNumber, setChequeNumber] = useState("");
  const [chequeBank, setChequeBank] = useState("");
  const [chequeDate, setChequeDate] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clientPaymentId, setClientPaymentId] = useState(makeClientPaymentId);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedPayment, setSavedPayment] = useState<IPaymentRecord | null>(null);
  const [shareResult, setShareResult] = useState<{ pdfPath: string; whatsappUrl: string } | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    setMode("cash");
    setAmountInput("");
    setReference("");
    setChequeNumber("");
    setChequeBank("");
    setChequeDate("");
    setSelectedIds([]);
    setClientPaymentId(makeClientPaymentId());
    setError(null);
    setSavedPayment(null);
    setShareResult(null);
  }, [open]);

  const parsedAmountPaise = useMemo(() => {
    if (!amountInput.trim()) return 0;
    const parsed = parseRupees(amountInput);
    return parsed !== null && parsed > 0 ? parsed : 0;
  }, [amountInput]);

  const allocationPreview = useMemo(() => {
    if (parsedAmountPaise <= 0) return null;
    const debts = openBills
      .filter((item) => item.openPaise > 0)
      .map((item) => ({
        id: item.id,
        businessDate: item.businessDate,
        amountPaise: item.openPaise,
        openPaise: item.openPaise,
      }));
    return allocateOldestFirst(
      debts,
      parsedAmountPaise,
      selectedIds.length > 0 ? selectedIds : undefined,
    );
  }, [openBills, parsedAmountPaise, selectedIds]);

  const billLabelById = useMemo(
    () =>
      new Map(
        openBills.map((item) => [item.id, `${item.billNo ?? item.id} (${item.businessDate})`]),
      ),
    [openBills],
  );

  const toggleBillSelection = (entryId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(entryId) ? prev : [...prev, entryId];
      return prev.filter((id) => id !== entryId);
    });
  };

  const handleSave = async () => {
    setError(null);
    const amountPaise = parseRupees(amountInput);
    if (amountPaise === null || amountPaise <= 0) {
      setError(labels.invalidAmount);
      return;
    }

    setIsSaving(true);
    try {
      const result = await call("payments.receive", {
        clientPaymentId,
        partyId,
        mode,
        amountPaise,
        reference: mode === "upi" || mode === "bank_transfer" ? reference.trim() || null : null,
        cheque:
          mode === "cheque"
            ? {
                number: chequeNumber.trim(),
                bank: chequeBank.trim(),
                date: chequeDate.trim(),
              }
            : null,
        allocateTo: selectedIds.length > 0 ? selectedIds : undefined,
      });
      setSavedPayment(result.payment);
      toast("success", `${labels.paymentSavedToast} (${result.payment.receiptNo})`);
      onSaved();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = async () => {
    if (!savedPayment) return;
    setError(null);
    try {
      await call("payments.printReceipt", { id: savedPayment.id, target: "receipt" });
      toast("success", labels.receiptPrintedToast);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const handleShare = async () => {
    if (!savedPayment) return;
    setError(null);
    try {
      const shared = await call("payments.shareReceipt", { id: savedPayment.id });
      setShareResult(shared);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} data-testid={TEST_IDS.dialog}>
        <Dialog.Title>
          {labels.dialogTitle} — {partyName}
        </Dialog.Title>

        <DialogScrollBody>
          <Flex direction="column" gap="3">
            {error && (
              <StatusMessage
                role="danger"
                label={uiText.status.error}
                testId={TEST_IDS.errorMessage}
              >
                {error}
              </StatusMessage>
            )}

            {savedPayment ? (
              <Flex direction="column" gap="3">
                <StatusMessage
                  role="success"
                  label={labels.receiptIssuedLabel}
                  testId={TEST_IDS.receiptBanner}
                >
                  {savedPayment.receiptNo} — {formatRupees(savedPayment.amountPaise)} (
                  {labels.modes[savedPayment.mode]})
                </StatusMessage>

                <Flex gap="2" wrap="wrap">
                  <Button
                    type="button"
                    variant="soft"
                    data-testid={TEST_IDS.printReceiptButton}
                    onClick={() => void handlePrint()}
                  >
                    {labels.printReceipt}
                  </Button>
                  <Button
                    type="button"
                    variant="soft"
                    data-testid={TEST_IDS.shareReceiptButton}
                    onClick={() => void handleShare()}
                  >
                    {labels.shareReceipt}
                  </Button>
                </Flex>

                {shareResult && (
                  <StatusMessage
                    role="primary"
                    label={labels.receiptSharedLabel}
                    testId={TEST_IDS.shareResultBox}
                  >
                    {shareResult.whatsappUrl}
                  </StatusMessage>
                )}
              </Flex>
            ) : (
              <>
                <Flex gap="3" wrap="wrap">
                  <Flex direction="column" gap="1">
                    <Text size="2" weight="medium">
                      {labels.modeLabel}
                    </Text>
                    <Select.Root
                      value={mode}
                      onValueChange={(nextMode) => setMode(nextMode as PaymentReceiptMode)}
                    >
                      <Select.Trigger data-testid={TEST_IDS.modeSelect} />
                      <Select.Content>
                        {PAYMENT_MODES.map((modeCode) => (
                          <Select.Item key={modeCode} value={modeCode}>
                            {labels.modes[modeCode]}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select.Root>
                  </Flex>

                  <Flex direction="column" gap="1" flexGrow="1">
                    <Text size="2" weight="medium">
                      {labels.amountLabel}
                    </Text>
                    <TextField.Root
                      data-testid={TEST_IDS.amountInput}
                      placeholder={placeholders.paymentAmount}
                      value={amountInput}
                      onChange={(changeEvent) => setAmountInput(changeEvent.target.value)}
                    />
                  </Flex>
                </Flex>

                {(mode === "upi" || mode === "bank_transfer") && (
                  <Flex direction="column" gap="1">
                    <Text size="2" weight="medium">
                      {labels.referenceLabel}
                    </Text>
                    <TextField.Root
                      data-testid={TEST_IDS.referenceInput}
                      placeholder={placeholders.paymentReference}
                      value={reference}
                      onChange={(changeEvent) => setReference(changeEvent.target.value)}
                    />
                  </Flex>
                )}

                {mode === "cheque" && (
                  <Flex gap="2" wrap="wrap">
                    <Flex direction="column" gap="1" flexGrow="1">
                      <Text size="2" weight="medium">
                        {labels.chequeNumberLabel}
                      </Text>
                      <TextField.Root
                        data-testid={TEST_IDS.chequeNumberInput}
                        placeholder={placeholders.chequeNumber}
                        value={chequeNumber}
                        onChange={(changeEvent) => setChequeNumber(changeEvent.target.value)}
                      />
                    </Flex>
                    <Flex direction="column" gap="1" flexGrow="1">
                      <Text size="2" weight="medium">
                        {labels.chequeBankLabel}
                      </Text>
                      <TextField.Root
                        data-testid={TEST_IDS.chequeBankInput}
                        placeholder={placeholders.chequeBank}
                        value={chequeBank}
                        onChange={(changeEvent) => setChequeBank(changeEvent.target.value)}
                      />
                    </Flex>
                    <Flex direction="column" gap="1">
                      <Text size="2" weight="medium">
                        {labels.chequeDateLabel}
                      </Text>
                      <TextField.Root
                        data-testid={TEST_IDS.chequeDateInput}
                        placeholder={placeholders.chequeDate}
                        value={chequeDate}
                        onChange={(changeEvent) => setChequeDate(changeEvent.target.value)}
                      />
                    </Flex>
                  </Flex>
                )}

                {openBills.length > 0 && (
                  <Flex direction="column" gap="2">
                    <Text size="2" weight="medium">
                      {labels.selectBillsLabel}
                    </Text>
                    {openBills.map((billItem) => (
                      <Text as="label" size="2" key={billItem.id}>
                        <Flex align="center" gap="2">
                          <Checkbox
                            data-testid={TEST_IDS.billCheckbox}
                            checked={selectedIds.includes(billItem.id)}
                            onCheckedChange={(checked) =>
                              toggleBillSelection(billItem.id, checked === true)
                            }
                          />
                          <span>
                            {billItem.billNo ?? billItem.id} · {billItem.businessDate} ·{" "}
                            {formatRupees(billItem.openPaise)}
                          </span>
                        </Flex>
                      </Text>
                    ))}
                  </Flex>
                )}

                {allocationPreview && (
                  <Card data-testid={TEST_IDS.previewBox}>
                    <Flex direction="column" gap="1">
                      <Text size="2" weight="bold">
                        {labels.previewTitle}
                      </Text>
                      {allocationPreview.allocations.map((line) => (
                        <Flex
                          key={line.settledEntryId}
                          justify="between"
                          data-testid={TEST_IDS.previewRow}
                        >
                          <Text size="2">
                            {billLabelById.get(line.settledEntryId) ?? line.settledEntryId}
                          </Text>
                          <Text size="2" weight="medium">
                            {formatRupees(line.amountPaise)}
                          </Text>
                        </Flex>
                      ))}
                      {allocationPreview.unallocatedPaise > 0 && (
                        <Flex justify="between" data-testid={TEST_IDS.previewAdvance}>
                          <Text size="2" color="blue">
                            {labels.advanceRemainder}
                          </Text>
                          <Text size="2" weight="bold" color="blue">
                            {formatRupees(allocationPreview.unallocatedPaise)}
                          </Text>
                        </Flex>
                      )}
                    </Flex>
                  </Card>
                )}
              </>
            )}
          </Flex>
        </DialogScrollBody>

        <Flex justify="end" gap="2" pt="3">
          {savedPayment ? (
            <Button
              type="button"
              data-testid={TEST_IDS.doneButton}
              onClick={() => onOpenChange(false)}
            >
              {labels.doneButton}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="soft"
                color="gray"
                data-testid={TEST_IDS.cancelButton}
                onClick={() => onOpenChange(false)}
              >
                {labels.cancelButton}
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                data-testid={TEST_IDS.saveButton}
                onClick={() => void handleSave()}
              >
                {labels.saveButton}
              </Button>
            </>
          )}
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
