import { Card, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { formatRupees, type IAgeingPartyRow } from "@shopos/core";
import { uiText } from "../../../../shared/text/strings";
import { AGEING_CARD_TEST_IDS as TEST_IDS } from "./constants";

export interface IAgeingCardProps {
  ageingRow: IAgeingPartyRow | null;
}

export function AgeingCard({ ageingRow }: IAgeingCardProps) {
  const labels = uiText.khata.ageing;
  const buckets = ageingRow?.buckets ?? { d0to30: 0, d31to60: 0, d61to90: 0, over90: 0 };
  const totalOpenPaise = ageingRow?.totalOpenPaise ?? 0;
  const bills = ageingRow?.bills ?? [];

  return (
    <Card data-testid={TEST_IDS.card}>
      <Flex direction="column" gap="3">
        <Heading size="3">{labels.cardTitle}</Heading>
        <Flex gap="5" wrap="wrap">
          <Flex direction="column">
            <Text size="1" color="gray">
              {labels.d0to30}
            </Text>
            <Text size="3" weight="bold" data-testid={TEST_IDS.bucket0to30}>
              {formatRupees(buckets.d0to30)}
            </Text>
          </Flex>
          <Flex direction="column">
            <Text size="1" color="gray">
              {labels.d31to60}
            </Text>
            <Text size="3" weight="bold" data-testid={TEST_IDS.bucket31to60}>
              {formatRupees(buckets.d31to60)}
            </Text>
          </Flex>
          <Flex direction="column">
            <Text size="1" color="gray">
              {labels.d61to90}
            </Text>
            <Text size="3" weight="bold" data-testid={TEST_IDS.bucket61to90}>
              {formatRupees(buckets.d61to90)}
            </Text>
          </Flex>
          <Flex direction="column">
            <Text size="1" color="gray">
              {labels.over90}
            </Text>
            <Text size="3" weight="bold" data-testid={TEST_IDS.bucketOver90}>
              {formatRupees(buckets.over90)}
            </Text>
          </Flex>
          <Flex direction="column">
            <Text size="1" color="gray">
              {labels.totalOpen}
            </Text>
            <Text size="3" weight="bold" data-testid={TEST_IDS.totalOpen}>
              {formatRupees(totalOpenPaise)}
            </Text>
          </Flex>
        </Flex>

        {bills.length === 0 ? (
          <Text size="2" color="gray" data-testid={TEST_IDS.emptyText}>
            {labels.noOpenBills}
          </Text>
        ) : (
          <Table.Root variant="surface" size="1" data-testid={TEST_IDS.billsTable}>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>{labels.billNo}</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>{labels.date}</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>{labels.ageDays}</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">{labels.openAmount}</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {bills.map((billItem) => (
                <Table.Row key={billItem.id} data-testid={TEST_IDS.billRow}>
                  <Table.Cell>{billItem.billNo ?? billItem.id}</Table.Cell>
                  <Table.Cell>{billItem.businessDate}</Table.Cell>
                  <Table.Cell>{billItem.ageDays}</Table.Cell>
                  <Table.Cell align="right">{formatRupees(billItem.openPaise)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Flex>
    </Card>
  );
}
