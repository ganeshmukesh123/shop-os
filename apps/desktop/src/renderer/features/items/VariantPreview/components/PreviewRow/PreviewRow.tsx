import { Checkbox, Table, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IPreviewCellProps, IPreviewRowProps } from "./types";
import { PREVIEW_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One number box of a combination; it is off while the combination is not kept. */
function PreviewCell({ label, placeholder, value, isDisabled, onChange }: IPreviewCellProps) {
  return (
    <Table.Cell>
      <TextField.Root
        data-testid={TEST_IDS.input}
        aria-label={label}
        placeholder={placeholder}
        inputMode="decimal"
        disabled={isDisabled}
        value={value}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
    </Table.Cell>
  );
}

/** One combination: keep it, and its price, opening stock and HSN (spec 002 T036, T090). */
export function PreviewRow({ row, unit, onToggle, onPrice, onOpening, onHsn }: IPreviewRowProps) {
  const text = uiText.family;
  const hints = uiText.placeholders.family;
  const variant = row.displayName;
  const isDisabled = !row.isChosen;
  return (
    <Table.Row>
      <Table.Cell>
        <Checkbox
          data-testid={TEST_IDS.keepCheckbox}
          aria-label={fillText(text.keepVariant, { variant })}
          checked={row.isChosen}
          onCheckedChange={() => onToggle(row.axisSignature)}
        />
      </Table.Cell>
      <Table.RowHeaderCell>{variant}</Table.RowHeaderCell>
      <PreviewCell
        label={fillText(text.priceFor, { variant })}
        placeholder={hints.variantPrice}
        value={row.priceText}
        isDisabled={isDisabled}
        onChange={(value) => onPrice(row.axisSignature, value)}
      />
      <PreviewCell
        label={fillText(text.openingFor, { unit, variant })}
        placeholder={hints.variantOpening}
        value={row.openingText}
        isDisabled={isDisabled}
        onChange={(value) => onOpening(row.axisSignature, value)}
      />
      <PreviewCell
        label={fillText(text.hsnFor, { variant })}
        placeholder={hints.hsn}
        value={row.hsnText}
        isDisabled={isDisabled}
        onChange={(value) => onHsn(row.axisSignature, value)}
      />
    </Table.Row>
  );
}
