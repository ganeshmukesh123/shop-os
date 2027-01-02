import { useState } from "react";
import { Button, Card, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import { formatSignedRupees, parseRupees, type ILedgerEntryView } from "@shopos/core";
import { call, messageOf } from "../../../../shared/api/api";
import { StatusMessage } from "../../../../shared/components/StatusMessage";
import { useToast } from "../../../../shared/components/Toast";
import { uiText } from "../../../../shared/text/strings";
import {
  ApprovalPrompt,
  extractApprovalRequirement,
  type IApprovalRequirement,
} from "../../../control/ApprovalPrompt";
import { formatBalanceWords } from "../../formatBalance";
import { LEDGER_TABLE_TEST_IDS as TEST_IDS } from "./constants";

export interface ILedgerTableProps {
  partyId: string;
  openingPaise: number;
  entries: ILedgerEntryView[];
  closingPaise: number;
  onAdjusted: () => void;
}

function parseSignedRupees(rawText: string): number | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const isNegative = trimmed.startsWith("-");
  const unsigned = isNegative ? trimmed.slice(1).trim() : trimmed;
  const paise = parseRupees(unsigned);
  if (paise === null || paise === 0) return null;
  return isNegative ? -paise : paise;
}

export function LedgerTable({
  partyId,
  openingPaise,
  entries,
  closingPaise,
  onAdjusted,
}: ILedgerTableProps) {
  const labels = uiText.khata.ledger;
  const placeholders = uiText.khata.placeholders;
  const toast = useToast();
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<IApprovalRequirement | null>(null);

  const submitAdjustment = async (approvalId?: string) => {
    setError(null);
    const amountPaise = parseSignedRupees(amountText);
    if (amountPaise === null) {
      setError("Enter a non-zero rupee amount.");
      return;
    }
    setIsBusy(true);
    try {
      await call("ledger.adjust", { partyId, amountPaise, note: note.trim(), approvalId });
      setAmountText("");
      setNote("");
      setPendingApproval(null);
      toast("success", labels.adjustedToast);
      onAdjusted();
    } catch (caughtError) {
      const requirement = extractApprovalRequirement(caughtError);
      if (requirement) {
        setPendingApproval(requirement);
      } else {
        setError(messageOf(caughtError));
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Heading size="4">{labels.title}</Heading>
        <Flex gap="4">
          <Text size="2" color="gray" data-testid={TEST_IDS.openingBalance}>
            {labels.openingBalance}: {formatBalanceWords(openingPaise)}
          </Text>
          <Text size="2" weight="bold" data-testid={TEST_IDS.closingBalance}>
            {labels.closingBalance}: {formatBalanceWords(closingPaise)}
          </Text>
        </Flex>
      </Flex>

      <Card>
        <Flex direction="column" gap="2">
          <Text size="2" weight="bold">
            {labels.adjustTitle}
          </Text>
          {error && (
            <StatusMessage role="danger" label={uiText.status.error} testId={TEST_IDS.errorMessage}>
              {error}
            </StatusMessage>
          )}
          <Flex gap="2" wrap="wrap" align="center">
            <TextField.Root
              data-testid={TEST_IDS.adjustAmountInput}
              placeholder={placeholders.adjustAmount}
              value={amountText}
              onChange={(changeEvent) => setAmountText(changeEvent.target.value)}
            />
            <TextField.Root
              data-testid={TEST_IDS.adjustNoteInput}
              placeholder={placeholders.adjustNote}
              value={note}
              onChange={(changeEvent) => setNote(changeEvent.target.value)}
            />
            <Button
              type="button"
              variant="soft"
              data-testid={TEST_IDS.adjustSubmitButton}
              disabled={isBusy || !amountText.trim() || !note.trim()}
              onClick={() => void submitAdjustment()}
            >
              {labels.adjustButton}
            </Button>
          </Flex>
        </Flex>
      </Card>

      {entries.length === 0 ? (
        <Text size="2" color="gray">
          {labels.empty}
        </Text>
      ) : (
        <Table.Root variant="surface" data-testid={TEST_IDS.table}>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.date}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.type}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.note}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.amount}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.running}</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {entries.map((entry) => (
              <Table.Row key={entry.id} data-testid={TEST_IDS.row}>
                <Table.Cell>{entry.businessDate}</Table.Cell>
                <Table.Cell>{entry.entryType}</Table.Cell>
                <Table.Cell>{entry.note ?? "—"}</Table.Cell>
                <Table.Cell>{formatSignedRupees(entry.amountPaise)}</Table.Cell>
                <Table.Cell>{formatBalanceWords(entry.runningBalancePaise)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      {pendingApproval && (
        <ApprovalPrompt
          requirement={pendingApproval}
          onApproved={(approvalId) => void submitAdjustment(approvalId)}
          onRejected={() => setPendingApproval(null)}
          onCancel={() => setPendingApproval(null)}
        />
      )}
    </Flex>
  );
}
