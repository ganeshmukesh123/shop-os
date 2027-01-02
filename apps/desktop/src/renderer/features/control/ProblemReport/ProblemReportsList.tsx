import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Flex, Heading, Select, Table, Text, TextField } from "@radix-ui/themes";
import type { IProblemReport, ProblemReportStatus } from "@shopos/core";
import { call } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { useRoleAccess } from "../AccessGate";
import { PROBLEM_REPORT_TEST_IDS as TEST_IDS } from "./constants";

export function ProblemReportsList() {
  const labels = uiText.controlAdmin.problemReport;
  const placeholders = uiText.controlAdmin.placeholders;
  const { can } = useRoleAccess();
  const toast = useToast();
  const [reports, setReports] = useState<IProblemReport[]>([]);
  const [exportPath, setExportPath] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setError(null);
    try {
      const result = await call("reports.list", {});
      setReports(result.reports);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleStatusChange = async (reportId: string, status: ProblemReportStatus) => {
    setError(null);
    try {
      const result = await call("reports.setStatus", { id: reportId, status });
      setReports((current) =>
        current.map((entry) => (entry.id === reportId ? result.report : entry)),
      );
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  };

  const handleExport = async () => {
    const trimmedPath = exportPath.trim();
    if (!trimmedPath) return;
    setError(null);
    try {
      await call("reports.export", { filePath: trimmedPath });
      toast("success", labels.exportedToast);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  };

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.listSection}>
      <Flex align="center" justify="between" wrap="wrap" gap="2">
        <Heading size="4">{labels.listTitle}</Heading>
        {can("data.export") && (
          <Flex align="center" gap="2">
            <TextField.Root
              data-testid={TEST_IDS.exportPathInput}
              placeholder={placeholders.reportExportPath}
              value={exportPath}
              onChange={(changeEvent) => setExportPath(changeEvent.target.value)}
            />
            <Button
              type="button"
              variant="soft"
              data-testid={TEST_IDS.exportButton}
              disabled={!exportPath.trim()}
              onClick={() => void handleExport()}
            >
              {labels.exportButton}
            </Button>
          </Flex>
        )}
      </Flex>

      {error && (
        <StatusMessage role="danger" label={labels.listTitle} testId={TEST_IDS.statusMessage}>
          {error}
        </StatusMessage>
      )}

      {reports.length === 0 ? (
        <Text color="gray" size="2" data-testid={TEST_IDS.emptyText}>
          {labels.empty}
        </Text>
      ) : (
        <Table.Root variant="surface" data-testid={TEST_IDS.listTable}>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.timeColumn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.screenColumn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.userColumn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.noteColumn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.attachmentsColumn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.statusColumn}</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {reports.map((report) => (
              <Table.Row key={report.id} data-testid={TEST_IDS.row}>
                <Table.Cell>{new Date(report.createdAt).toLocaleString()}</Table.Cell>
                <Table.Cell>{report.screen}</Table.Cell>
                <Table.Cell>{report.userName}</Table.Cell>
                <Table.Cell>{report.text || "—"}</Table.Cell>
                <Table.Cell>
                  <Flex gap="1" wrap="wrap">
                    {report.photoPath && <Badge color="blue">{labels.photoBadge}</Badge>}
                    {report.voicePath && <Badge color="purple">{labels.voiceBadge}</Badge>}
                  </Flex>
                </Table.Cell>
                <Table.Cell>
                  <Select.Root
                    value={report.status}
                    onValueChange={(nextStatus) =>
                      void handleStatusChange(report.id, nextStatus as ProblemReportStatus)
                    }
                  >
                    <Select.Trigger data-testid={TEST_IDS.statusSelect} />
                    <Select.Content>
                      <Select.Item value="new">{labels.statusNew}</Select.Item>
                      <Select.Item value="seen">{labels.statusSeen}</Select.Item>
                      <Select.Item value="done">{labels.statusDone}</Select.Item>
                    </Select.Content>
                  </Select.Root>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}
    </Flex>
  );
}
