import { useCallback, useEffect, useState } from "react";
import { Button, Card, Dialog, Flex, Select, Text, TextField } from "@radix-ui/themes";
import {
  formatRupees,
  type IMessageTemplateRecord,
  type IPartyStatementView,
  type IStatementWarning,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { STATEMENT_SHARE_TEST_IDS as TEST_IDS } from "./constants";

function defaultPeriod(): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - 90 * 86_400_000);
  const from = start.toISOString().slice(0, 10);
  return { from, to };
}

export interface IStatementShareDialogProps {
  open: boolean;
  partyId: string;
  partyName: string;
  primaryPhone: string | null;
  onOpenChange: (open: boolean) => void;
}

export function StatementShareDialog({
  open,
  partyId,
  partyName,
  primaryPhone,
  onOpenChange,
}: IStatementShareDialogProps) {
  const labels = uiText.khata.statements;
  const placeholders = uiText.khata.placeholders;
  const [fromDate, setFromDate] = useState(() => defaultPeriod().from);
  const [toDate, setToDate] = useState(() => defaultPeriod().to);
  const [templates, setTemplates] = useState<IMessageTemplateRecord[]>([]);
  const [templateCode, setTemplateCode] = useState("statement_en");
  const [preview, setPreview] = useState<IPartyStatementView | null>(null);
  const [pdfPath, setPdfPath] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<IStatementWarning[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const loadPreview = useCallback(
    async (from: string, to: string) => {
      setError(null);
      try {
        const built = await call("statements.build", { partyId, from, to });
        setPreview(built.statement);
        setPdfPath(built.pdfPath);
      } catch (caughtError) {
        setError(messageOf(caughtError));
      }
    },
    [partyId],
  );

  useEffect(() => {
    if (!open) return;
    const period = defaultPeriod();
    setFromDate(period.from);
    setToDate(period.to);
    setWhatsappUrl(null);
    setWarnings([]);
    setError(null);
    void loadPreview(period.from, period.to);
    void call("templates.list", { kind: "statement" })
      .then((res) => {
        setTemplates(res.templates);
        if (res.templates[0]) setTemplateCode(res.templates[0].code);
      })
      .catch(() => {});
  }, [open, loadPreview]);

  const handleSend = async () => {
    setError(null);
    setIsSending(true);
    try {
      const shared = await call("statements.share", {
        partyId,
        from: fromDate,
        to: toDate,
        templateCode,
      });
      setPdfPath(shared.pdfPath);
      setWhatsappUrl(shared.whatsappUrl);
      setWarnings(shared.warnings);
      if (primaryPhone) {
        const queryPart = shared.whatsappUrl.split("?text=")[1] ?? "";
        await call("whatsapp.open", {
          phone: primaryPhone,
          message: decodeURIComponent(queryPart),
        });
      }
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSending(false);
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

            <Flex gap="2" align="end" wrap="wrap">
              <Flex direction="column" gap="1">
                <Text size="2" weight="medium">
                  {labels.fromLabel}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.fromInput}
                  placeholder={placeholders.statementFrom}
                  value={fromDate}
                  onChange={(changeEvent) => setFromDate(changeEvent.target.value)}
                />
              </Flex>
              <Flex direction="column" gap="1">
                <Text size="2" weight="medium">
                  {labels.toLabel}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.toInput}
                  placeholder={placeholders.statementTo}
                  value={toDate}
                  onChange={(changeEvent) => setToDate(changeEvent.target.value)}
                />
              </Flex>
              <Button
                type="button"
                variant="soft"
                data-testid={TEST_IDS.refreshButton}
                onClick={() => void loadPreview(fromDate, toDate)}
              >
                {labels.refreshPreview}
              </Button>
            </Flex>

            {templates.length > 0 && (
              <Flex direction="column" gap="1">
                <Text size="2" weight="medium">
                  {labels.templateLabel}
                </Text>
                <Select.Root value={templateCode} onValueChange={setTemplateCode}>
                  <Select.Trigger data-testid={TEST_IDS.templateSelect} />
                  <Select.Content>
                    {templates.map((tpl) => (
                      <Select.Item key={tpl.code} value={tpl.code}>
                        {tpl.code} ({tpl.language.toUpperCase()})
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Root>
              </Flex>
            )}

            {preview && (
              <Card data-testid={TEST_IDS.previewCard}>
                <Flex direction="column" gap="1">
                  <Flex justify="between">
                    <Text size="2" color="gray">
                      {labels.openingLabel}
                    </Text>
                    <Text size="2" weight="bold" data-testid={TEST_IDS.openingText}>
                      {formatRupees(preview.openingPaise)}
                    </Text>
                  </Flex>
                  <Flex justify="between">
                    <Text size="2" color="gray">
                      {labels.entriesLabel}
                    </Text>
                    <Text size="2">{preview.entries.length}</Text>
                  </Flex>
                  <Flex justify="between">
                    <Text size="2" color="gray">
                      {labels.closingLabel}
                    </Text>
                    <Text size="2" weight="bold" data-testid={TEST_IDS.closingText}>
                      {formatRupees(preview.closingPaise)}
                    </Text>
                  </Flex>
                  {pdfPath && (
                    <Text size="1" color="gray">
                      {labels.pdfSavedPrefix} {pdfPath}
                    </Text>
                  )}
                </Flex>
              </Card>
            )}

            {warnings.map((warning) => (
              <StatusMessage
                key={warning.code}
                role="warning"
                label={labels.warningLabel}
                testId={TEST_IDS.warningMessage}
              >
                {warning.message}
              </StatusMessage>
            ))}

            {whatsappUrl && (
              <StatusMessage role="success" label={labels.sentLabel} testId={TEST_IDS.sentBanner}>
                {whatsappUrl}
              </StatusMessage>
            )}
          </Flex>
        </DialogScrollBody>

        <Flex justify="end" gap="2" pt="3">
          <Button
            type="button"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.closeButton}
            onClick={() => onOpenChange(false)}
          >
            {labels.closeButton}
          </Button>
          <Button
            type="button"
            disabled={isSending}
            data-testid={TEST_IDS.sendButton}
            onClick={() => void handleSend()}
          >
            {labels.sendWhatsApp}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
