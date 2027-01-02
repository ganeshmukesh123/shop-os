import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, Flex, Heading, Select, Table, Text } from "@radix-ui/themes";
import { formatRupees, type IMessageTemplateRecord, type IOverduePartyRow } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { useRoleAccess } from "../../control/AccessGate";
import { TemplateEditor } from "./TemplateEditor";
import { REMINDERS_TEST_IDS as TEST_IDS } from "./constants";

export function RemindersPanel() {
  const labels = uiText.khata.reminders;
  const { can } = useRoleAccess();

  const [overdue, setOverdue] = useState<IOverduePartyRow[]>([]);
  const [templates, setTemplates] = useState<IMessageTemplateRecord[]>([]);
  const [templateCode, setTemplateCode] = useState("reminder_en");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [sentCount, setSentCount] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [overdueRes, templateRes] = await Promise.all([
        call("reminders.overdueList", {}),
        call("templates.list", { kind: "reminder" }),
      ]);
      setOverdue(overdueRes.parties);
      setTemplates(templateRes.templates);
      if (
        templateRes.templates.length > 0 &&
        !templateRes.templates.some((tpl) => tpl.code === templateCode)
      ) {
        setTemplateCode(templateRes.templates[0]!.code);
      }
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  }, [templateCode]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendableParties = overdue.filter((row) => Boolean(row.phone));
  const currentParty =
    activeIndex !== null && activeIndex < sendableParties.length
      ? sendableParties[activeIndex]!
      : null;

  const handleStart = () => {
    setError(null);
    setSentCount(0);
    setIsDone(false);
    if (sendableParties.length > 0) setActiveIndex(0);
  };

  const advance = (nextSentCount: number) => {
    if (activeIndex === null) return;
    if (activeIndex + 1 >= sendableParties.length) {
      setActiveIndex(null);
      setIsDone(true);
      setSentCount(nextSentCount);
    } else {
      setActiveIndex(activeIndex + 1);
      setSentCount(nextSentCount);
    }
  };

  const handleSendAndNext = async () => {
    if (!currentParty || !currentParty.phone) return;
    setError(null);
    setIsSending(true);
    try {
      const prepared = await call("reminders.prepare", {
        partyId: currentParty.partyId,
        templateCode,
      });
      const queryPart = prepared.whatsappUrl.split("?text=")[1] ?? "";
      await call("whatsapp.open", {
        phone: currentParty.phone,
        message: decodeURIComponent(queryPart),
      });
      advance(sentCount + 1);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Heading size="3">{labels.title}</Heading>
        <Flex gap="2" align="center" wrap="wrap">
          {templates.length > 0 && (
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
          )}
          {can("settings.edit") && (
            <Button
              type="button"
              variant="soft"
              color="gray"
              data-testid={TEST_IDS.editTemplatesButton}
              onClick={() => setIsEditorOpen(true)}
            >
              {labels.editTemplates}
            </Button>
          )}
          {sendableParties.length > 0 && (
            <Button type="button" data-testid={TEST_IDS.startButton} onClick={handleStart}>
              {labels.startSending} ({sendableParties.length})
            </Button>
          )}
        </Flex>
      </Flex>

      {error && (
        <StatusMessage role="danger" label={uiText.status.error} testId={TEST_IDS.errorMessage}>
          {error}
        </StatusMessage>
      )}

      {currentParty && (
        <Card data-testid={TEST_IDS.stepCard}>
          <Flex justify="between" align="center" wrap="wrap" gap="3">
            <Flex direction="column" gap="1">
              <Text size="1" color="gray" data-testid={TEST_IDS.sentCountText}>
                {labels.sentCountLabel}: {sentCount} / {sendableParties.length}
              </Text>
              <Heading size="4" data-testid={TEST_IDS.stepPartyName}>
                {currentParty.name}
              </Heading>
              <Text size="2">
                {currentParty.phone} · {formatRupees(currentParty.overduePaise)} ·{" "}
                {fillText(labels.daysOverdue, { days: currentParty.maxDaysOverdue })}
              </Text>
            </Flex>
            <Flex gap="2">
              <Button
                type="button"
                variant="soft"
                color="gray"
                data-testid={TEST_IDS.skipButton}
                onClick={() => advance(sentCount)}
              >
                {labels.skipButton}
              </Button>
              <Button
                type="button"
                disabled={isSending}
                data-testid={TEST_IDS.sendNextButton}
                onClick={() => void handleSendAndNext()}
              >
                {labels.sendAndNext}
              </Button>
            </Flex>
          </Flex>
        </Card>
      )}

      {isDone && (
        <StatusMessage role="success" label={labels.allDone} testId={TEST_IDS.doneBanner}>
          {labels.sentCountLabel}: {sentCount} / {sendableParties.length}
        </StatusMessage>
      )}

      {overdue.length === 0 ? (
        <Text size="2" color="gray" data-testid={TEST_IDS.emptyText}>
          {labels.noOverdue}
        </Text>
      ) : (
        <Table.Root variant="surface" data-testid={TEST_IDS.table}>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.columns.party}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.phone}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.oldestBill}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell align="right">
                {labels.columns.overdueAmount}
              </Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell align="right">
                {labels.columns.overdueDays}
              </Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {overdue.map((partyRow) => (
              <Table.Row key={partyRow.partyId} data-testid={TEST_IDS.row}>
                <Table.Cell>{partyRow.name}</Table.Cell>
                <Table.Cell>
                  {partyRow.phone ?? <Badge color="gray">{labels.noPhone}</Badge>}
                </Table.Cell>
                <Table.Cell>{partyRow.oldestBillNo ?? partyRow.oldestBillDate}</Table.Cell>
                <Table.Cell align="right">{formatRupees(partyRow.overduePaise)}</Table.Cell>
                <Table.Cell align="right">{partyRow.maxDaysOverdue}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      <TemplateEditor
        open={isEditorOpen}
        onOpenChange={setIsEditorOpen}
        onSaved={(updated) => setTemplates(updated.filter((tpl) => tpl.kind === "reminder"))}
      />
    </Flex>
  );
}
