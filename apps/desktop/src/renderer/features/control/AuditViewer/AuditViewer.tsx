import { useCallback, useEffect, useState } from "react";
import { Button, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import type { IAuditEntry, IAuditVerifyResult } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { StatusBadge } from "../../../shared/components/StatusBadge";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { formatDeviceDateTime } from "../../../shared/text/formatDeviceDateTime";
import { uiText } from "../../../shared/text/strings";
import { AUDIT_VIEWER_TEST_IDS as TEST_IDS } from "./constants";

export function AuditViewer() {
  const labels = uiText.controlAdmin.auditViewer;
  const placeholders = uiText.controlAdmin.placeholders;
  const [entries, setEntries] = useState<IAuditEntry[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [verification, setVerification] = useState<IAuditVerifyResult | null>(null);
  const [errorText, setErrorText] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const loadEntries = useCallback(async () => {
    setErrorText("");
    try {
      const response = await call("audit.list", {
        ...(actionFilter.trim() ? { action: actionFilter.trim() } : {}),
        ...(entityFilter.trim() ? { entityId: entityFilter.trim() } : {}),
        limit: 100,
        offset: 0,
      });
      setEntries(response.entries);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    }
  }, [actionFilter, entityFilter]);

  const runVerify = useCallback(async () => {
    setIsVerifying(true);
    setErrorText("");
    try {
      setVerification(await call("audit.verify", {}));
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsVerifying(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    void runVerify();
  }, [runVerify]);

  const isBroken = verification?.brokenAtSeq !== undefined;
  const badgeLabel = isBroken ? `${labels.brokenAt} ${verification!.brokenAtSeq}` : labels.verified;

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Heading size="4">{labels.title}</Heading>
        <Flex gap="2" align="center">
          {verification && (
            <StatusBadge
              testId={TEST_IDS.chainBadge}
              role={isBroken ? "danger" : "success"}
              label={badgeLabel}
            />
          )}
          <Button
            size="2"
            variant="soft"
            data-testid={TEST_IDS.verifyButton}
            loading={isVerifying}
            onClick={() => void runVerify()}
          >
            {labels.verify}
          </Button>
        </Flex>
      </Flex>
      <Flex gap="2" wrap="wrap">
        <TextField.Root
          placeholder={placeholders.auditAction}
          data-testid={TEST_IDS.actionFilterInput}
          value={actionFilter}
          onChange={(changeEvent) => setActionFilter(changeEvent.target.value)}
        />
        <TextField.Root
          placeholder={placeholders.auditEntity}
          data-testid={TEST_IDS.entityFilterInput}
          value={entityFilter}
          onChange={(changeEvent) => setEntityFilter(changeEvent.target.value)}
        />
      </Flex>
      {errorText && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
          {errorText}
        </StatusMessage>
      )}
      {entries.length === 0 ? (
        <Text size="2" color="gray">
          {labels.empty}
        </Text>
      ) : (
        <Table.Root variant="surface" size="1">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.seq}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.time}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.user}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.action}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.before}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.after}</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {entries.map((entry) => (
              <Table.Row key={`${entry.deviceId}-${entry.seq}`} data-testid={TEST_IDS.row}>
                <Table.Cell>{entry.seq}</Table.Cell>
                <Table.Cell>
                  {formatDeviceDateTime(new Date(entry.deviceTime).toISOString())}
                </Table.Cell>
                <Table.Cell>{entry.userName ?? entry.userId ?? "—"}</Table.Cell>
                <Table.Cell>{entry.action}</Table.Cell>
                <Table.Cell data-testid={TEST_IDS.beforeCell}>{entry.beforeJson ?? "—"}</Table.Cell>
                <Table.Cell data-testid={TEST_IDS.afterCell}>{entry.afterJson ?? "—"}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}
    </Flex>
  );
}
