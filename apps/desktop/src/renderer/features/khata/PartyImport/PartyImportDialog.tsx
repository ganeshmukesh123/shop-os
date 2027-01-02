import { useEffect, useState } from "react";
import { Badge, Button, Card, Dialog, Flex, Table, Text, TextField } from "@radix-ui/themes";
import {
  formatRupees,
  parseRupees,
  type IPartyImportCommitResult,
  type IPartyImportPreview,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { PARTY_IMPORT_TEST_IDS as TEST_IDS } from "./constants";

function parseSignedTotal(raw: string): number | null {
  const cleaned = raw.trim().replace(/^₹\s*/, "");
  if (!cleaned) return null;
  const isNegative = cleaned.startsWith("-");
  const unsigned = isNegative ? cleaned.slice(1).trim() : cleaned.replace(/^\+/, "").trim();
  const mag = parseRupees(unsigned);
  if (mag === null) return null;
  return isNegative ? -mag : mag;
}

export interface IPartyImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function PartyImportDialog({ open, onOpenChange, onImported }: IPartyImportDialogProps) {
  const labels = uiText.khata.partyImport;
  const placeholders = uiText.khata.placeholders;

  const [filePath, setFilePath] = useState("");
  const [preview, setPreview] = useState<IPartyImportPreview | null>(null);
  const [confirmTotal, setConfirmTotal] = useState("");
  const [commitResult, setCommitResult] = useState<IPartyImportCommitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFilePath("");
    setPreview(null);
    setConfirmTotal("");
    setCommitResult(null);
    setError(null);
  }, [open]);

  const runPreview = async (targetPath: string) => {
    setError(null);
    setCommitResult(null);
    setIsBusy(true);
    try {
      const nextPreview = await call("import.parties.preview", { filePath: targetPath.trim() });
      setPreview(nextPreview);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const handleChooseFile = async () => {
    setError(null);
    try {
      const picked = await call("import.pickFile", {});
      if (picked.path) {
        setFilePath(picked.path);
        await runPreview(picked.path);
      }
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setError(null);
    const parsedTotal = parseSignedTotal(confirmTotal);
    if (parsedTotal === null) {
      setError(labels.invalidTotal);
      return;
    }
    setIsBusy(true);
    try {
      const committed = await call("import.parties.commit", {
        previewId: preview.previewId,
        confirmedTotalPaise: parsedTotal,
      });
      setCommitResult(committed);
      onImported();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} data-testid={TEST_IDS.dialog}>
        <Dialog.Title>{labels.dialogTitle}</Dialog.Title>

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

            <Flex gap="2" align="center" wrap="wrap">
              <Button
                type="button"
                variant="soft"
                data-testid={TEST_IDS.chooseFileButton}
                onClick={() => void handleChooseFile()}
              >
                {labels.chooseFile}
              </Button>
              <Flex flexGrow="1">
                <TextField.Root
                  data-testid={TEST_IDS.filePathInput}
                  placeholder={placeholders.importFilePath}
                  value={filePath}
                  onChange={(changeEvent) => setFilePath(changeEvent.target.value)}
                />
              </Flex>
              <Button
                type="button"
                variant="soft"
                disabled={isBusy || !filePath.trim()}
                data-testid={TEST_IDS.previewButton}
                onClick={() => void runPreview(filePath)}
              >
                {labels.previewButton}
              </Button>
            </Flex>

            {preview && (
              <Card data-testid={TEST_IDS.summaryCard}>
                <Flex gap="5" wrap="wrap">
                  <Flex direction="column">
                    <Text size="1" color="gray">
                      {labels.rowsOkLabel}
                    </Text>
                    <Text size="4" weight="bold" data-testid={TEST_IDS.rowsOkText}>
                      {preview.rowsOk}
                    </Text>
                  </Flex>
                  <Flex direction="column">
                    <Text size="1" color="gray">
                      {labels.errorsLabel}
                    </Text>
                    <Text
                      size="4"
                      weight="bold"
                      color={preview.errors.length > 0 ? "red" : "green"}
                    >
                      {preview.errors.length}
                    </Text>
                  </Flex>
                  <Flex direction="column">
                    <Text size="1" color="gray">
                      {labels.duplicatesLabel}
                    </Text>
                    <Text size="4" weight="bold">
                      {preview.duplicateGroups.length}
                    </Text>
                  </Flex>
                  <Flex direction="column">
                    <Text size="1" color="gray">
                      {labels.openingTotalLabel}
                    </Text>
                    <Text size="4" weight="bold" data-testid={TEST_IDS.openingTotalText}>
                      {formatRupees(preview.openingTotalPaise)}
                    </Text>
                  </Flex>
                </Flex>
              </Card>
            )}

            {preview && preview.errors.length > 0 && (
              <Table.Root variant="surface" size="1" data-testid={TEST_IDS.errorsTable}>
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeaderCell>{labels.columns.row}</Table.ColumnHeaderCell>
                    <Table.ColumnHeaderCell>{labels.columns.column}</Table.ColumnHeaderCell>
                    <Table.ColumnHeaderCell>{labels.columns.message}</Table.ColumnHeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {preview.errors.map((err, idx) => (
                    <Table.Row
                      key={`${err.row}-${err.column}-${idx}`}
                      data-testid={TEST_IDS.errorRow}
                    >
                      <Table.Cell>{err.row}</Table.Cell>
                      <Table.Cell>{err.column}</Table.Cell>
                      <Table.Cell>{err.message}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            )}

            {preview && preview.duplicateGroups.length > 0 && (
              <Card data-testid={TEST_IDS.duplicatesBox}>
                <Flex direction="column" gap="2">
                  <Text size="2" weight="bold">
                    {labels.duplicatesLabel}
                  </Text>
                  {preview.duplicateGroups.map((group) => (
                    <Flex
                      key={`${group.reason}-${group.key}`}
                      gap="2"
                      align="center"
                      wrap="wrap"
                      data-testid={TEST_IDS.duplicateGroup}
                    >
                      <Badge color="amber">{labels.duplicateReasons[group.reason]}</Badge>
                      <Text size="2">
                        {group.key}:{" "}
                        {group.rows.map((member) => `#${member.row} ${member.name}`).join(", ")}
                      </Text>
                    </Flex>
                  ))}
                </Flex>
              </Card>
            )}

            {preview && !commitResult && (
              <Flex direction="column" gap="1">
                <Text size="2" weight="medium">
                  {labels.confirmLabel}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.confirmTotalInput}
                  placeholder={placeholders.importConfirmTotal}
                  value={confirmTotal}
                  onChange={(changeEvent) => setConfirmTotal(changeEvent.target.value)}
                />
              </Flex>
            )}

            {commitResult && (
              <StatusMessage
                role="success"
                label={labels.committedLabel}
                testId={TEST_IDS.successBanner}
              >
                {fillText(labels.committedSummary, {
                  parties: commitResult.partiesCreated,
                  entries: commitResult.openingEntries,
                })}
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
          {preview && !commitResult && (
            <Button
              type="button"
              disabled={isBusy}
              data-testid={TEST_IDS.commitButton}
              onClick={() => void handleCommit()}
            >
              {labels.commitButton}
            </Button>
          )}
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
