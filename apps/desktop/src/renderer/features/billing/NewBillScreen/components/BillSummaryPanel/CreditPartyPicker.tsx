import { useEffect, useState } from "react";
import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import type { IPartyCreditCheckResult, IPartySearchRow } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { formatBalanceWords } from "../../../../khata/formatBalance";
import { BILL_SUMMARY_PANEL_TEST_IDS as TEST_IDS } from "./constants";

export interface ICreditPartyPickerProps {
  partyId: string | null | undefined;
  partyName: string | undefined;
  grandTotalPaise: number;
  onSelect: (party: { id: string; name: string } | null) => void;
}

export function CreditPartyPicker({
  partyId,
  partyName,
  grandTotalPaise,
  onSelect,
}: ICreditPartyPickerProps) {
  const labels = uiText.khata.billing;
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<IPartySearchRow[]>([]);
  const [creditCheck, setCreditCheck] = useState<IPartyCreditCheckResult | null>(null);
  const [creditError, setCreditError] = useState<string | null>(null);

  useEffect(() => {
    if (partyId) return;
    let cancelled = false;
    call("parties.search", { query: query.trim() || undefined, limit: 8 })
      .then((result) => {
        if (!cancelled) setMatches(result.parties);
      })
      .catch(() => {
        if (!cancelled) setMatches([]);
      });
    return () => {
      cancelled = true;
    };
  }, [partyId, query]);

  useEffect(() => {
    if (!partyId || grandTotalPaise <= 0) {
      setCreditCheck(null);
      setCreditError(null);
      return;
    }
    let cancelled = false;
    call("ledger.checkCredit", { partyId, newCreditPaise: grandTotalPaise })
      .then((result) => {
        if (!cancelled) {
          setCreditCheck(result);
          setCreditError(null);
        }
      })
      .catch((caughtError) => {
        if (!cancelled) {
          setCreditCheck(null);
          setCreditError(messageOf(caughtError));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [partyId, grandTotalPaise]);

  return (
    <Flex direction="column" gap="2">
      <Text as="div" size="2" weight="bold">
        {labels.partyLabel}
      </Text>
      {partyId ? (
        <Flex align="center" gap="2" wrap="wrap">
          <Text size="2" weight="medium" data-testid={TEST_IDS.selectedPartyText}>
            {partyName || partyId}
          </Text>
          <Button type="button" size="1" variant="soft" color="gray" onClick={() => onSelect(null)}>
            {labels.clearParty}
          </Button>
        </Flex>
      ) : (
        <>
          <TextField.Root
            data-testid={TEST_IDS.partySearchInput}
            placeholder={uiText.khata.placeholders.billPartySearch}
            value={query}
            onChange={(changeEvent) => setQuery(changeEvent.target.value)}
          />
          <Flex direction="column" gap="1">
            {matches.map((partyRow) => (
              <Button
                key={partyRow.id}
                type="button"
                size="1"
                variant="soft"
                color="gray"
                data-testid={TEST_IDS.partyOption}
                onClick={() => onSelect({ id: partyRow.id, name: partyRow.name })}
              >
                {partyRow.name} — {formatBalanceWords(partyRow.balancePaise)}
              </Button>
            ))}
          </Flex>
        </>
      )}

      {creditError && (
        <StatusMessage
          role="danger"
          label={labels.creditBlockedLabel}
          testId={TEST_IDS.creditStatusMessage}
        >
          {creditError}
        </StatusMessage>
      )}
      {creditCheck?.status === "warn_near_limit" && (
        <StatusMessage
          role="warning"
          label={labels.nearLimitLabel}
          testId={TEST_IDS.creditStatusMessage}
        >
          {fillText(labels.nearLimitMessage, { percent: Math.round(creditCheck.usedBp / 100) })}
        </StatusMessage>
      )}
      {(creditCheck?.status === "over_limit" || creditCheck?.status === "overdue") && (
        <StatusMessage
          role="warning"
          label={labels.approvalNeededLabel}
          testId={TEST_IDS.creditStatusMessage}
        >
          {creditCheck.reason ?? labels.approvalNeededLabel}
        </StatusMessage>
      )}
    </Flex>
  );
}
