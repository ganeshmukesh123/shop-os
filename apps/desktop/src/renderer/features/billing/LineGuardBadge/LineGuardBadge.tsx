import { Badge, Button, Flex } from "@radix-ui/themes";
import { formatRupees, type IDraftLine } from "@shopos/core";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { LINE_GUARD_BADGE_TEST_IDS as TEST_IDS } from "./constants";

interface ILineGuardBadgeProps {
  line: IDraftLine;
  onSwitchBatch?: () => void;
}

/**
 * Displays MRP cap, below-cost, and cost-unknown guards as words plus colour (spec 003 T034),
 * along with a batch switcher when the item has multiple batches.
 */
export function LineGuardBadge({ line, onSwitchBatch }: ILineGuardBadgeProps) {
  const text = uiText.advancedBilling.guards;
  const batches = line.batches ?? [];
  const activeBatch = batches.find((batch) => batch.id === line.batchId) ?? batches[0] ?? null;

  const badge = (() => {
    if (line.guard === "above_mrp" && line.mrpCapPaise !== null && line.mrpCapPaise !== undefined) {
      return (
        <Badge data-testid={TEST_IDS.aboveMrpBadge} color="red" variant="solid" size="1">
          {fillText(text.aboveMrp, { mrp: formatRupees(line.mrpCapPaise) })}
        </Badge>
      );
    }
    if (line.guard === "below_cost") {
      return (
        <Badge data-testid={TEST_IDS.belowCostBadge} color="amber" variant="soft" size="1">
          {text.belowCost}
        </Badge>
      );
    }
    if (line.guard === "cost_unknown") {
      return (
        <Badge data-testid={TEST_IDS.costUnknownBadge} color="gray" variant="soft" size="1">
          {text.costUnknown}
        </Badge>
      );
    }
    return null;
  })();

  const batchSwitcher =
    batches.length > 1 && activeBatch ? (
      <Button
        data-testid={TEST_IDS.batchButton}
        type="button"
        size="1"
        variant="outline"
        color="gray"
        onClick={onSwitchBatch}
        title={text.switchBatch}
      >
        {activeBatch.batchCode
          ? fillText(text.batchLabel, {
              code: activeBatch.batchCode,
              mrp: formatRupees(activeBatch.mrpCapPaise),
            })
          : fillText(text.batchUnnamed, { mrp: formatRupees(activeBatch.mrpCapPaise) })}
      </Button>
    ) : null;

  if (!badge && !batchSwitcher) return null;

  return (
    <Flex gap="2" align="center" wrap="wrap" mt="1">
      {badge}
      {batchSwitcher}
    </Flex>
  );
}
