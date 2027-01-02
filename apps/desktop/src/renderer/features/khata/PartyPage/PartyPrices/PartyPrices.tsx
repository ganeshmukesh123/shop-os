import { useState } from "react";
import { Button, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { formatRupees, type IPartyPriceRow } from "@shopos/core";
import { call, messageOf } from "../../../../shared/api/api";
import { StatusMessage } from "../../../../shared/components/StatusMessage";
import { useToast } from "../../../../shared/components/Toast";
import { uiText } from "../../../../shared/text/strings";
import { PARTY_PRICES_TEST_IDS as TEST_IDS } from "./constants";

export interface IPartyPricesProps {
  partyId: string;
  prices: IPartyPriceRow[];
  onSaved: () => void;
}

export function PartyPrices({ partyId, prices, onSaved }: IPartyPricesProps) {
  const labels = uiText.khata.prices;
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const handleRemove = async (itemId: string) => {
    setError(null);
    setIsBusy(true);
    try {
      const remaining = prices
        .filter((row) => row.itemId !== itemId)
        .map((row) => ({ itemId: row.itemId, pricePaise: row.pricePaise }));
      await call("parties.setPrices", { partyId, prices: remaining });
      toast("success", labels.savedToast);
      onSaved();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Flex direction="column" gap="2" data-testid={TEST_IDS.section}>
      <Heading size="4">{labels.title}</Heading>
      {error && (
        <StatusMessage role="danger" label={uiText.status.error}>
          {error}
        </StatusMessage>
      )}
      {prices.length === 0 ? (
        <Text size="2" color="gray">
          {labels.empty}
        </Text>
      ) : (
        <Table.Root variant="surface">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{labels.item}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{labels.price}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {prices.map((row) => (
              <Table.Row key={row.itemId} data-testid={TEST_IDS.row}>
                <Table.Cell>{row.itemName}</Table.Cell>
                <Table.Cell>{formatRupees(row.pricePaise)}</Table.Cell>
                <Table.Cell>
                  <Button
                    type="button"
                    size="1"
                    variant="ghost"
                    color="red"
                    disabled={isBusy}
                    onClick={() => void handleRemove(row.itemId)}
                  >
                    {labels.remove}
                  </Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}
    </Flex>
  );
}
