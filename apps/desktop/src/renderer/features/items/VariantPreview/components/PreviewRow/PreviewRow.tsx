import { Checkbox, Table, TextField } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import type { IPreviewCellProps, IPreviewRowProps } from "./types";

/** One number box of a combination; it is off while the combination is not kept. */
function PreviewCell(props: IPreviewCellProps) {
  const { label, placeholder, value, isDisabled, errorId, onChange } = props;
  return (
    <Table.Cell>
      <TextField.Root
        aria-label={label}
        placeholder={placeholder}
        inputMode="decimal"
        disabled={isDisabled}
        value={value}
        {...invalidFieldProps(errorId !== undefined, errorId ?? "")}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
    </Table.Cell>
  );
}

/** The price, opening stock and HSN boxes of one combination. */
function PreviewNumberCells(props: IPreviewRowProps) {
  const { row, unit, issues = {}, errorId, onPrice, onOpening, onHsn } = props;
  const found = issues[row.axisSignature] ?? {};
  const text = uiText.family;
  const hints = uiText.placeholders.family;
  const variant = row.displayName;
  const isDisabled = !row.isChosen;
  return (
    <>
      <PreviewCell
        label={fillText(text.priceFor, { variant })}
        placeholder={hints.variantPrice}
        value={row.priceText}
        isDisabled={isDisabled}
        errorId={found.isPriceInvalid ? errorId : undefined}
        onChange={(value) => onPrice(row.axisSignature, value)}
      />
      <PreviewCell
        label={fillText(text.openingFor, { unit, variant })}
        placeholder={hints.variantOpening}
        value={row.openingText}
        isDisabled={isDisabled}
        errorId={found.isOpeningInvalid ? errorId : undefined}
        onChange={(value) => onOpening(row.axisSignature, value)}
      />
      <PreviewCell
        label={fillText(text.hsnFor, { variant })}
        placeholder={hints.hsn}
        value={row.hsnText}
        isDisabled={isDisabled}
        errorId={found.isHsnInvalid ? errorId : undefined}
        onChange={(value) => onHsn(row.axisSignature, value)}
      />
    </>
  );
}

/** One combination: keep it, and its price, opening stock and HSN (spec 002 T036, T090). */
export function PreviewRow(props: IPreviewRowProps) {
  const { row, onToggle } = props;
  const variant = row.displayName;
  return (
    <Table.Row>
      <Table.Cell>
        <Checkbox
          aria-label={fillText(uiText.family.keepVariant, { variant })}
          checked={row.isChosen}
          onCheckedChange={() => onToggle(row.axisSignature)}
        />
      </Table.Cell>
      <Table.RowHeaderCell>{variant}</Table.RowHeaderCell>
      <PreviewNumberCells {...props} />
    </Table.Row>
  );
}
