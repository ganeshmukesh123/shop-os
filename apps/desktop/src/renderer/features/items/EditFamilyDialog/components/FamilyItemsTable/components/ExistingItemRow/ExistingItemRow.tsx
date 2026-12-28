import { Checkbox, Table, Text } from "@radix-ui/themes";
import { formatQuantity } from "@shopos/core";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "../../constants";
import type { IExistingItemRowProps } from "../../types";
import { HsnCell } from "../HsnCell";
import { NameCell } from "../NameCell";
import { PriceCell } from "../PriceCell";
import { useId } from "react";

const TEXT = uiText.editFamily;

function statusOf(item: IExistingItemRowProps["item"]) {
  if (item.isActive) return item.wasActive ? undefined : TEXT.willReactivate;
  return item.wasActive ? TEXT.willBeInactive : TEXT.inactive;
}

/** One saved item: its tick, price (with "was" once changed), stock as it is, and HSN. */
export function ExistingItemRow({ item, problemOf, onChange }: IExistingItemRowProps) {
  const name = { item: item.displayName };
  const activeProblem = problemOf("isActive");
  const activeErrorId = useId();
  return (
    <Table.Row data-testid={TEST_IDS.itemRow}>
      <Table.Cell>
        <Checkbox
          data-testid={TEST_IDS.activeCheckbox}
          aria-label={fillText(TEXT.activeLabel, name)}
          aria-invalid={activeProblem !== undefined}
          aria-describedby={activeProblem ? activeErrorId : undefined}
          checked={item.isActive}
          onCheckedChange={(checked) => onChange({ isActive: checked === true })}
        />
      </Table.Cell>
      <NameCell
        name={item.displayName}
        note={statusOf(item)}
        activeProblem={activeProblem}
        activeErrorId={activeErrorId}
        problem={problemOf("row")}
      />
      <PriceCell
        itemName={item.displayName}
        priceText={item.priceText}
        wasPaise={item.wasPaise}
        problem={problemOf("pricePaise")}
        onChange={(priceText) => onChange({ priceText })}
      />
      <Table.Cell>
        <Text data-testid={TEST_IDS.stockText} size="2">
          {`${formatQuantity(item.stockMilli)} ${item.unit}`}
        </Text>
      </Table.Cell>
      <HsnCell
        itemName={item.displayName}
        hsnText={item.hsnText}
        problem={problemOf("hsnCode")}
        onChange={(hsnText) => onChange({ hsnText })}
      />
    </Table.Row>
  );
}
