import { Flex, Text } from "@radix-ui/themes";
import { formatRupees } from "@shopos/core";
import { stockText } from "../../cellWords";
import type { ICellFaceProps } from "./types";

/** What a cell shows: "₹320.00" over "6 pcs"; stock below zero in orange (with its word beside). */
export function CellFace({ cell, item }: ICellFaceProps) {
  const isBelowZero = cell.stockMilli < 0;
  return (
    <Flex direction="column" align="end">
      <Text size="2" weight="bold">
        {formatRupees(cell.pricePaise)}
      </Text>
      <Text size="1" color={isBelowZero ? "orange" : "gray"}>
        {stockText(cell, item)}
      </Text>
    </Flex>
  );
}
