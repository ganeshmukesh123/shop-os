import { useCallback, useEffect, useState } from "react";
import { Button, Card, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import { formatRupees, type IDayCloseSummaryResult } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { DAY_CLOSE_TEST_IDS as TEST_IDS } from "./constants";

export function DayClose({ refreshKey = 0 }: { refreshKey?: number }) {
  const text = uiText.controlAdmin.dayClose;
  const placeholders = uiText.controlAdmin.placeholders;
  const [businessDate, setBusinessDate] = useState("");
  const [summary, setSummary] = useState<IDayCloseSummaryResult | null>(null);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [errorText, setErrorText] = useState("");

  const load = useCallback(async () => {
    setErrorText("");
    try {
      const payload = /^\d{4}-\d{2}-\d{2}$/.test(businessDate.trim())
        ? { businessDate: businessDate.trim() }
        : {};
      setSummary(await call("dayClose.summary", payload));
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    }
  }, [businessDate]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="end" wrap="wrap" gap="2">
        <Heading size="4">{text.title}</Heading>
        <Flex gap="2" align="end">
          <Text as="label" size="2">
            {text.date}
            <TextField.Root
              mt="1"
              placeholder={placeholders.dayCloseDate}
              data-testid={TEST_IDS.dateInput}
              value={businessDate}
              onChange={(changeEvent) => setBusinessDate(changeEvent.target.value)}
            />
          </Text>
          <Button variant="soft" data-testid={TEST_IDS.refreshButton} onClick={() => void load()}>
            {text.refresh}
          </Button>
        </Flex>
      </Flex>
      {errorText && (
        <StatusMessage role="danger" label={uiText.status.error}>
          {errorText}
        </StatusMessage>
      )}
      {summary && summary.openExceptions.length > 0 && (
        <StatusMessage testId={TEST_IDS.exceptionsBanner} role="warning" label={text.openAlerts}>
          {summary.openExceptions
            .map((alert) => `${alert.kind}: ${alert.detail ?? ""}`)
            .join(" | ")}
        </StatusMessage>
      )}
      {summary && (
        <Card>
          <Flex direction="column" gap="3">
            <Table.Root size="1" variant="surface">
              <Table.Body>
                {Object.entries(summary.salesByMode).map(([mode, bucket]) => (
                  <Table.Row key={mode} data-testid={TEST_IDS.modeRow}>
                    <Table.RowHeaderCell>{mode.toUpperCase()}</Table.RowHeaderCell>
                    <Table.Cell>
                      {bucket ? formatRupees(bucket.amountPaise) : text.notInUse}
                    </Table.Cell>
                    <Table.Cell>
                      {bucket && bucket.documentIds.length > 0 && (
                        <Button
                          size="1"
                          variant="ghost"
                          onClick={() => setSelectedDocs(bucket.documentIds)}
                        >
                          {bucket.documentIds.length} {text.documents}
                        </Button>
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
                <Table.Row>
                  <Table.RowHeaderCell>{text.pendingUpi}</Table.RowHeaderCell>
                  <Table.Cell>
                    {summary.pendingUpi
                      ? formatRupees(summary.pendingUpi.amountPaise)
                      : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.creditGiven}</Table.RowHeaderCell>
                  <Table.Cell>
                    {summary.creditGiven
                      ? formatRupees(summary.creditGiven.amountPaise)
                      : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.collections}</Table.RowHeaderCell>
                  <Table.Cell>
                    {summary.collections
                      ? formatRupees(summary.collections.amountPaise)
                      : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.returns}</Table.RowHeaderCell>
                  <Table.Cell>
                    {summary.returns ? formatRupees(summary.returns.amountPaise) : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.cancels}</Table.RowHeaderCell>
                  <Table.Cell data-testid={TEST_IDS.cancelsText}>
                    {summary.cancels ? formatRupees(summary.cancels.amountPaise) : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.approvals}</Table.RowHeaderCell>
                  <Table.Cell data-testid={TEST_IDS.approvalsText}>
                    {summary.approvals.count}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
                <Table.Row>
                  <Table.RowHeaderCell>{text.cashDrawer}</Table.RowHeaderCell>
                  <Table.Cell data-testid={TEST_IDS.cashSummaryText}>
                    {summary.cash
                      ? `${formatRupees(summary.cash.countedPaise)} (diff ${formatRupees(summary.cash.variancePaise)})`
                      : text.notInUse}
                  </Table.Cell>
                  <Table.Cell />
                </Table.Row>
              </Table.Body>
            </Table.Root>
            {selectedDocs.length > 0 && (
              <Text size="1" color="gray" data-testid={TEST_IDS.drilldownList}>
                {text.documents}: {selectedDocs.join(", ")}
              </Text>
            )}
          </Flex>
        </Card>
      )}
    </Flex>
  );
}
