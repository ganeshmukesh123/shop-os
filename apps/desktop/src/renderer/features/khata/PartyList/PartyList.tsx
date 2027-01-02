import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Checkbox, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import {
  formatRupees,
  type ILedgerAgeingResult,
  type IPartySearchRow,
  type IPartyWarning,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { useRoleAccess } from "../../control/AccessGate";
import { formatBalanceWords } from "../formatBalance";
import { PartyForm } from "../PartyForm";
import { PartyImportDialog } from "../PartyImport";
import { PartyPage } from "../PartyPage";
import { RemindersPanel } from "../Reminders";
import { AgeingList } from "./AgeingList";
import { PARTY_LIST_TEST_IDS as TEST_IDS } from "./constants";

type KhataListView = "parties" | "ageing" | "reminders";

export function PartyList() {
  const labels = uiText.khata;
  const { can } = useRoleAccess();
  const [view, setView] = useState<KhataListView>("parties");
  const [query, setQuery] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [parties, setParties] = useState<IPartySearchRow[]>([]);
  const [ageing, setAgeing] = useState<ILedgerAgeingResult | null>(null);
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [warnings, setWarnings] = useState<IPartyWarning[]>([]);
  const [verifyText, setVerifyText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadParties = useCallback(async () => {
    setError(null);
    try {
      const result = await call("parties.search", {
        query: query.trim() || undefined,
        includeInactive,
        limit: 100,
      });
      setParties(result.parties);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  }, [query, includeInactive]);

  const loadAgeing = useCallback(async () => {
    setError(null);
    try {
      const result = await call("ledger.ageing", {});
      setAgeing(result);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  }, []);

  useEffect(() => {
    if (view === "parties") {
      void loadParties();
    } else if (view === "ageing") {
      void loadAgeing();
    }
  }, [view, loadParties, loadAgeing]);

  const handleVerify = async () => {
    setError(null);
    setVerifyText(null);
    try {
      const result = await call("ledger.verify", {});
      if (result.mismatches.length === 0) {
        setVerifyText(`${labels.verifiedOk} (${result.partiesChecked}).`);
      } else {
        setVerifyText(`${labels.mismatchFound}: ${result.mismatches.length}`);
      }
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  if (selectedPartyId) {
    return (
      <PartyPage
        partyId={selectedPartyId}
        onBack={() => {
          setSelectedPartyId(null);
          void loadParties();
        }}
      />
    );
  }

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Flex align="center" gap="3" wrap="wrap">
          <Heading size="4">{labels.title}</Heading>
          <Flex gap="1">
            <Button
              type="button"
              size="1"
              variant={view === "parties" ? "solid" : "soft"}
              data-testid={TEST_IDS.viewPartiesButton}
              onClick={() => setView("parties")}
            >
              {labels.ageing.viewParties}
            </Button>
            <Button
              type="button"
              size="1"
              variant={view === "ageing" ? "solid" : "soft"}
              data-testid={TEST_IDS.viewAgeingButton}
              onClick={() => setView("ageing")}
            >
              {labels.ageing.viewAgeing}
            </Button>
            <Button
              type="button"
              size="1"
              variant={view === "reminders" ? "solid" : "soft"}
              data-testid={TEST_IDS.viewRemindersButton}
              onClick={() => setView("reminders")}
            >
              {labels.reminders.viewReminders}
            </Button>
          </Flex>
        </Flex>
        <Flex gap="2" align="center" wrap="wrap">
          {can("report.profit") && (
            <Button
              type="button"
              variant="soft"
              color="gray"
              data-testid={TEST_IDS.verifyButton}
              onClick={() => void handleVerify()}
            >
              {labels.verifyBalances}
            </Button>
          )}
          {can("item.edit") && (
            <Button
              type="button"
              variant="soft"
              color="gray"
              data-testid={TEST_IDS.importButton}
              onClick={() => setIsImportOpen(true)}
            >
              {labels.partyImport.buttonLabel}
            </Button>
          )}
          {can("bill.create") && (
            <Button
              type="button"
              data-testid={TEST_IDS.addButton}
              onClick={() => setIsAddOpen(true)}
            >
              {labels.addParty}
            </Button>
          )}
        </Flex>
      </Flex>

      {view === "parties" && (
        <Flex gap="3" align="center" wrap="wrap">
          <TextField.Root
            data-testid={TEST_IDS.searchInput}
            placeholder={labels.placeholders.search}
            value={query}
            onChange={(changeEvent) => setQuery(changeEvent.target.value)}
          />
          <Text as="label" size="2">
            <Flex align="center" gap="2">
              <Checkbox
                checked={includeInactive}
                onCheckedChange={(checked) => setIncludeInactive(checked === true)}
              />
              {labels.includeInactive}
            </Flex>
          </Text>
        </Flex>
      )}

      {error && (
        <StatusMessage role="danger" label={uiText.status.error}>
          {error}
        </StatusMessage>
      )}

      {warnings.map((warning) => (
        <StatusMessage
          key={`${warning.code}-${warning.message}`}
          role="warning"
          label={labels.form.warningLabel}
          testId={TEST_IDS.warningMessage}
        >
          {warning.message}
        </StatusMessage>
      ))}

      {verifyText && (
        <StatusMessage role="success" label={labels.verifyBalances} testId={TEST_IDS.verifyMessage}>
          {verifyText}
        </StatusMessage>
      )}

      {view === "ageing" && <AgeingList ageing={ageing} onSelectParty={setSelectedPartyId} />}
      {view === "reminders" && <RemindersPanel />}

      {view === "parties" && parties.length === 0 && (
        <Text size="2" color="gray" data-testid={TEST_IDS.emptyText}>
          {query.trim() ? labels.noMatch : labels.empty}
        </Text>
      )}

      {view === "parties" && parties.length > 0 && (
        <Table.Root variant="surface" data-testid={TEST_IDS.table}>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.columns.name}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.type}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.phone}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.balance}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.limit}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.columns.status}</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {parties.map((partyRow) => (
              <Table.Row key={partyRow.id} data-testid={TEST_IDS.row}>
                <Table.Cell>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSelectedPartyId(partyRow.id)}
                  >
                    {partyRow.name}
                  </Button>
                </Table.Cell>
                <Table.Cell>{labels.types[partyRow.type]}</Table.Cell>
                <Table.Cell>{partyRow.primaryPhone ?? "—"}</Table.Cell>
                <Table.Cell>{formatBalanceWords(partyRow.balancePaise)}</Table.Cell>
                <Table.Cell>
                  {partyRow.creditLimitPaise !== null
                    ? formatRupees(partyRow.creditLimitPaise)
                    : "—"}
                </Table.Cell>
                <Table.Cell>
                  <Flex gap="1">
                    {!partyRow.isActive && <Badge color="gray">{labels.inactiveBadge}</Badge>}
                    {partyRow.isOverdue && <Badge color="red">{labels.overdueBadge}</Badge>}
                  </Flex>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      <PartyForm
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onSaved={(_savedParty, savedWarnings) => {
          setWarnings(savedWarnings);
          void loadParties();
        }}
      />

      <PartyImportDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImported={() => void loadParties()}
      />
    </Flex>
  );
}
