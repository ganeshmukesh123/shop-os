import { Table } from "@radix-ui/themes";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { PreviewRow } from "./components/PreviewRow";
import type { IVariantPreviewProps } from "./types";

/** Every combination, to keep or not, with its price, opening stock and HSN (spec 002 T036). */
export function VariantPreview(props: IVariantPreviewProps) {
  const { rows, unit } = props;
  if (rows.length === 0) return null;
  const text = uiText.family;
  return (
    <Table.Root size="1" aria-label={text.combinations}>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{text.keep}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.variant}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.price}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{fillText(text.openingColumn, { unit })}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.hsn}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {rows.map((row) => (
          <PreviewRow key={row.axisSignature} {...props} row={row} />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
