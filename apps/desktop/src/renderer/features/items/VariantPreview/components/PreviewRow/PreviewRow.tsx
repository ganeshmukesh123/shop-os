import { Checkbox, Table, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IPreviewRowProps } from "./types";

/** One combination: keep it, and its price, opening stock and HSN (spec 002 T036, T090). */
export function PreviewRow({ row, unit, onToggle, onPrice, onOpening, onHsn }: IPreviewRowProps) {
  const text = uiText.family;
  const field = (label: string, value: string, onChange: (value: string) => void) => (
    <Table.Cell>
      <TextField.Root
        aria-label={label}
        inputMode="decimal"
        disabled={!row.isChosen}
        value={value}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
    </Table.Cell>
  );
  const variant = row.displayName;
  return (
    <Table.Row>
      <Table.Cell>
        <Checkbox
          aria-label={fillText(text.keepVariant, { variant })}
          checked={row.isChosen}
          onCheckedChange={() => onToggle(row.axisSignature)}
        />
      </Table.Cell>
      <Table.RowHeaderCell>{variant}</Table.RowHeaderCell>
      {field(fillText(text.priceFor, { variant }), row.priceText, (value) =>
        onPrice(row.axisSignature, value),
      )}
      {field(fillText(text.openingFor, { unit, variant }), row.openingText, (value) =>
        onOpening(row.axisSignature, value),
      )}
      {field(fillText(text.hsnFor, { variant }), row.hsnText, (value) =>
        onHsn(row.axisSignature, value),
      )}
    </Table.Row>
  );
}
