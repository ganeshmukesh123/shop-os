import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, Flex, Heading, Separator, Text } from "@radix-ui/themes";
import {
  formatRupees,
  type ConsentPurpose,
  type IAgeingPartyRow,
  type ILedgerEntryView,
  type IParty,
  type IPartyConsentState,
  type IPartyPhone,
  type IPartyPriceRow,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { formatBalanceWords } from "../formatBalance";
import { PartyForm } from "../PartyForm";
import { ReceivePaymentDialog } from "../ReceivePayment";
import { StatementShareDialog } from "../StatementShare";
import { AgeingCard } from "./AgeingCard";
import { LedgerTable } from "./LedgerTable";
import { PartyPrices } from "./PartyPrices";
import { PARTY_PAGE_TEST_IDS as TEST_IDS } from "./constants";

interface ILoadedParty {
  party: IParty;
  phones: IPartyPhone[];
  balancePaise: number;
  consent: IPartyConsentState;
  prices: IPartyPriceRow[];
  openingPaise: number;
  entries: ILedgerEntryView[];
  closingPaise: number;
  ageingRow: IAgeingPartyRow | null;
}

export interface IPartyPageProps {
  partyId: string;
  onBack: () => void;
}

export function PartyPage({ partyId, onBack }: IPartyPageProps) {
  const labels = uiText.khata;
  const [detail, setDetail] = useState<ILoadedParty | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [partyResult, ledgerResult, ageingResult] = await Promise.all([
        call("parties.get", { id: partyId }),
        call("ledger.list", { partyId }),
        call("ledger.ageing", { partyId }),
      ]);
      setDetail({
        party: partyResult.party,
        phones: partyResult.phones,
        balancePaise: partyResult.balancePaise,
        consent: partyResult.consent,
        prices: partyResult.prices,
        openingPaise: ledgerResult.openingPaise,
        entries: ledgerResult.entries,
        closingPaise: ledgerResult.closingPaise,
        ageingRow: ageingResult.rows[0] ?? null,
      });
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  }, [partyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleActive = async () => {
    if (!detail) return;
    try {
      await call("parties.setActive", { id: partyId, isActive: !detail.party.isActive });
      await load();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const handleToggleConsent = async (purpose: ConsentPurpose, current: boolean | null) => {
    try {
      await call("parties.recordConsent", {
        partyId,
        purpose,
        granted: current !== true,
        source: "party_page",
      });
      await load();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  return (
    <Flex direction="column" gap="4" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Flex align="center" gap="2">
          <Button
            type="button"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.backButton}
            onClick={onBack}
          >
            {labels.backToList}
          </Button>
          {detail && (
            <>
              <Heading size="5" data-testid={TEST_IDS.nameHeading}>
                {detail.party.name}
              </Heading>
              <Badge color={detail.party.isActive ? "green" : "gray"}>
                {detail.party.isActive ? labels.activeBadge : labels.inactiveBadge}
              </Badge>
            </>
          )}
        </Flex>
        {detail && (
          <Flex gap="2" wrap="wrap">
            <Button
              type="button"
              data-testid={TEST_IDS.receivePaymentButton}
              onClick={() => setIsReceiveOpen(true)}
            >
              {labels.payments.receiveButton}
            </Button>
            <Button
              type="button"
              variant="soft"
              data-testid={TEST_IDS.sendStatementButton}
              onClick={() => setIsStatementOpen(true)}
            >
              {labels.statements.sendButton}
            </Button>
            <Button
              type="button"
              variant="soft"
              data-testid={TEST_IDS.editButton}
              onClick={() => setIsEditOpen(true)}
            >
              {labels.editParty}
            </Button>
            <Button
              type="button"
              variant="soft"
              color={detail.party.isActive ? "red" : "green"}
              data-testid={TEST_IDS.toggleActiveButton}
              onClick={() => void handleToggleActive()}
            >
              {detail.party.isActive ? labels.deactivate : labels.reactivate}
            </Button>
          </Flex>
        )}
      </Flex>

      {error && (
        <StatusMessage role="danger" label={uiText.status.error} testId={TEST_IDS.errorMessage}>
          {error}
        </StatusMessage>
      )}

      {detail && (
        <>
          <Card>
            <Flex gap="5" wrap="wrap" align="center">
              <Flex direction="column">
                <Text size="1" color="gray">
                  {labels.columns.balance}
                </Text>
                <Text size="5" weight="bold" data-testid={TEST_IDS.balanceText}>
                  {formatBalanceWords(detail.balancePaise)}
                </Text>
              </Flex>
              <Flex direction="column">
                <Text size="1" color="gray">
                  {labels.columns.limit}
                </Text>
                <Text size="3" weight="medium">
                  {detail.party.creditLimitPaise !== null
                    ? formatRupees(detail.party.creditLimitPaise)
                    : "—"}
                </Text>
              </Flex>
              <Flex direction="column">
                <Text size="1" color="gray">
                  {labels.columns.phone}
                </Text>
                <Text size="2">
                  {detail.phones.map((phoneRow) => phoneRow.phone).join(", ") || "—"}
                </Text>
              </Flex>
              <Flex direction="column" gap="1">
                <Text size="1" color="gray">
                  {labels.consent.title}
                </Text>
                <Flex gap="2" align="center">
                  <Text size="2">
                    {labels.consent.marketing}:{" "}
                    {detail.consent.marketing ? labels.consent.granted : labels.consent.withdrawn}
                  </Text>
                  <Button
                    type="button"
                    size="1"
                    variant="ghost"
                    onClick={() => void handleToggleConsent("marketing", detail.consent.marketing)}
                  >
                    {detail.consent.marketing
                      ? labels.consent.toggleWithdraw
                      : labels.consent.toggleGrant}
                  </Button>
                </Flex>
              </Flex>
            </Flex>
          </Card>

          <AgeingCard ageingRow={detail.ageingRow} />

          <LedgerTable
            partyId={partyId}
            openingPaise={detail.openingPaise}
            entries={detail.entries}
            closingPaise={detail.closingPaise}
            onAdjusted={() => void load()}
          />

          <Separator size="4" />

          <PartyPrices partyId={partyId} prices={detail.prices} onSaved={() => void load()} />

          <ReceivePaymentDialog
            open={isReceiveOpen}
            partyId={partyId}
            partyName={detail.party.name}
            openBills={detail.ageingRow?.bills ?? []}
            onOpenChange={setIsReceiveOpen}
            onSaved={() => void load()}
          />

          <StatementShareDialog
            open={isStatementOpen}
            partyId={partyId}
            partyName={detail.party.name}
            primaryPhone={
              detail.phones.find((row) => row.isPrimary)?.phone ?? detail.phones[0]?.phone ?? null
            }
            onOpenChange={setIsStatementOpen}
          />

          <PartyForm
            open={isEditOpen}
            editingParty={{ party: detail.party, phones: detail.phones }}
            onOpenChange={setIsEditOpen}
            onSaved={() => void load()}
          />
        </>
      )}
    </Flex>
  );
}
