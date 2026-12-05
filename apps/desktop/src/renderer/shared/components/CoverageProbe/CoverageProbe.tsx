import { Badge, Flex, Text } from "@radix-ui/themes";
import type { ICoverageProbeProps } from "./types";

/** THROWAWAY (never merge): an untested component to check that SonarQube Cloud reports uncovered new code. */
export function CoverageProbe({ itemName, quantityMilli, ratePaise }: ICoverageProbeProps) {
  const isOutOfStock = quantityMilli <= 0;
  const amountPaise = Math.round((quantityMilli * ratePaise) / 1000);
  return (
    <Flex gap="2" align="center">
      <Text>{itemName}</Text>
      <Text>{amountPaise}</Text>
      {isOutOfStock && <Badge color="red">Out of stock</Badge>}
    </Flex>
  );
}
