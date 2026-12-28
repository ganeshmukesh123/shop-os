import { useId } from "react";
import { Button, Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { NO_CHARGE_ROW_ISSUES } from "./chargeRows";
import { ChargeRow } from "./components/ChargeRow";
import { TINT_CHARGES_TEST_IDS as TEST_IDS } from "./constants";
import type { ITintChargesProps } from "./types";

/** The tint charge per pack size, e.g. 4 L ₹60.00 (spec 002 T066, FR-015); state from the screen. */
export function TintCharges({ charges }: ITintChargesProps) {
  const text = uiText.tinting.charges;
  const errorId = useId();
  return (
    <Flex direction="column" gap="3" pt="3">
      <Text color="gray">{text.description}</Text>
      {charges.rows.map((row) => (
        <ChargeRow
          key={row.key}
          row={row}
          issues={charges.issuesByRowKey[row.key] ?? NO_CHARGE_ROW_ISSUES}
          errorId={errorId}
          onChange={(patch) => charges.change(row.key, patch)}
          onRemove={() => charges.removeRow(row.key)}
        />
      ))}
      {charges.loadError && (
        <StatusMessage
          testId={TEST_IDS.loadErrorMessage}
          role="danger"
          label={uiText.tinting.errorLabel}
          action={{ label: text.retry, onClick: charges.retry }}
        >
          {charges.loadError}
        </StatusMessage>
      )}
      {charges.error && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          id={errorId}
          role="danger"
          label={uiText.tinting.errorLabel}
        >
          {charges.error}
        </StatusMessage>
      )}
      <Flex gap="3">
        <Button
          data-testid={TEST_IDS.addAPackSizeButton}
          size="3"
          variant="soft"
          disabled={charges.isLocked}
          onClick={charges.addRow}
        >
          {text.addRow}
        </Button>
        <Button
          data-testid={TEST_IDS.saveChargesButton}
          size="3"
          disabled={charges.isLocked}
          onClick={() => void charges.save()}
        >
          {text.save}
        </Button>
      </Flex>
    </Flex>
  );
}
