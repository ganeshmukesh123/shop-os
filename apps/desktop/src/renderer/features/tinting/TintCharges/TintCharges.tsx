import { Button, Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { ChargeRow } from "./components/ChargeRow";
import { CHARGES_ERROR_ID } from "./constants";
import type { ITintChargesProps } from "./types";

/** The tint charge per pack size, e.g. 4 L ₹60.00 (spec 002 T066, FR-015); state from the screen. */
export function TintCharges({ charges }: ITintChargesProps) {
  const text = uiText.tinting.charges;
  const isRefused = charges.error === text.incomplete;
  return (
    <Flex direction="column" gap="3" pt="3">
      <Text color="gray">{text.description}</Text>
      {charges.rows.map((row) => (
        <ChargeRow
          key={row.key}
          row={row}
          isRefused={isRefused}
          onChange={(patch) => charges.change(row.key, patch)}
          onRemove={() => charges.removeRow(row.key)}
        />
      ))}
      {charges.loadError && (
        <StatusMessage
          role="danger"
          label={uiText.tinting.errorLabel}
          action={{ label: text.retry, onClick: charges.retry }}
        >
          {charges.loadError}
        </StatusMessage>
      )}
      {charges.error && (
        <StatusMessage id={CHARGES_ERROR_ID} role="danger" label={uiText.tinting.errorLabel}>
          {charges.error}
        </StatusMessage>
      )}
      <Flex gap="3">
        <Button size="3" variant="soft" disabled={charges.isLocked} onClick={charges.addRow}>
          {text.addRow}
        </Button>
        <Button size="3" disabled={charges.isLocked} onClick={() => void charges.save()}>
          {text.save}
        </Button>
      </Flex>
    </Flex>
  );
}
