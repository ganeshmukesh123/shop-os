import { Button, Flex, Table, Text } from "@radix-ui/themes";
import { formatRupees, type ILedgerAgeingResult } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import { PARTY_LIST_TEST_IDS as TEST_IDS } from "./constants";

export interface IAgeingListProps {
  ageing: ILedgerAgeingResult | null;
  onSelectParty: (partyId: string) => void;
}

export function AgeingList({ ageing, onSelectParty }: IAgeingListProps) {
  const labels = uiText.khata.ageing;
  const rows = ageing?.rows ?? [];

  if (rows.length === 0) {
    return (
      <Text size="2" color="gray" data-testid={TEST_IDS.emptyText}>
        {labels.noOpenParties}
      </Text>
    );
  }

  return (
    <Flex direction="column" gap="2">
      <Table.Root variant="surface" data-testid={TEST_IDS.ageingTable}>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{uiText.khata.columns.name}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">{labels.d0to30}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">{labels.d31to60}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">{labels.d61to90}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">{labels.over90}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">{labels.totalOpen}</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((partyRow) => (
            <Table.Row key={partyRow.partyId} data-testid={TEST_IDS.ageingRow}>
              <Table.Cell>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onSelectParty(partyRow.partyId)}
                >
                  {partyRow.partyName}
                </Button>
              </Table.Cell>
              <Table.Cell align="right">{formatRupees(partyRow.buckets.d0to30)}</Table.Cell>
              <Table.Cell align="right">{formatRupees(partyRow.buckets.d31to60)}</Table.Cell>
              <Table.Cell align="right">{formatRupees(partyRow.buckets.d61to90)}</Table.Cell>
              <Table.Cell align="right">{formatRupees(partyRow.buckets.over90)}</Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(partyRow.totalOpenPaise)}</Text>
              </Table.Cell>
            </Table.Row>
          ))}
          {ageing && (
            <Table.Row data-testid={TEST_IDS.ageingTotals}>
              <Table.Cell>
                <Text weight="bold">{labels.totalOpen}</Text>
              </Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(ageing.totals.d0to30)}</Text>
              </Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(ageing.totals.d31to60)}</Text>
              </Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(ageing.totals.d61to90)}</Text>
              </Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(ageing.totals.over90)}</Text>
              </Table.Cell>
              <Table.Cell align="right">
                <Text weight="bold">{formatRupees(ageing.totals.totalOpenPaise)}</Text>
              </Table.Cell>
            </Table.Row>
          )}
        </Table.Body>
      </Table.Root>
    </Flex>
  );
}
