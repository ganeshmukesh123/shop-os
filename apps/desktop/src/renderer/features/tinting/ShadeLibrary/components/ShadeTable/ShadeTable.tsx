import { Button, Table } from "@radix-ui/themes";
import { formatRupees, type ITintShade } from "@shopos/core";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IShadeTableProps } from "./types";
import { SHADE_TABLE_TEST_IDS as TEST_IDS } from "./constants";

const kindOf = (shade: ITintShade) =>
  shade.source === "library"
    ? uiText.tinting.shades.library
    : fillText(uiText.tinting.shades.customFor, {
        label: shade.customerLabel ?? shade.siteLabel ?? "",
      });

function formatLastPrice(shade: ITintShade): string {
  const hasPrice = shade.lastAmountPaise !== null && shade.lastAmountPaise !== undefined;
  return hasPrice ? formatRupees(shade.lastAmountPaise!) : uiText.tinting.shades.noPrice;
}

function ShadeRow(props: {
  shade: ITintShade;
  showVersions: boolean;
  onVersions: (shade: ITintShade) => void;
}) {
  const { shade, showVersions, onVersions } = props;
  const text = uiText.tinting.shades;
  const hasFormula = shade.hasFormula !== false;
  return (
    <Table.Row>
      <Table.RowHeaderCell data-testid={TEST_IDS.nameRowHeader}>
        {shade.shadeName}
      </Table.RowHeaderCell>
      <Table.Cell data-testid={TEST_IDS.brandCell}>{shade.brandName ?? text.noPrice}</Table.Cell>
      <Table.Cell data-testid={TEST_IDS.codeCell}>{shade.shadeCode}</Table.Cell>
      <Table.Cell data-testid={TEST_IDS.kindCell}>{kindOf(shade)}</Table.Cell>
      <Table.Cell data-testid={TEST_IDS.lastPriceCell}>{formatLastPrice(shade)}</Table.Cell>
      {showVersions && (
        <Table.Cell>
          {hasFormula && (
            <Button
              data-testid={TEST_IDS.versionsButton}
              size="1"
              variant="soft"
              aria-label={`${text.versions}: ${shade.shadeName}`}
              onClick={() => onVersions(shade)}
            >
              {text.versions}
            </Button>
          )}
        </Table.Cell>
      )}
    </Table.Row>
  );
}

/** Shades table: brand, code, kind, last machine price, and formula versions only when formulas exist. */
export function ShadeTable({ shades, onVersions }: IShadeTableProps) {
  const text = uiText.tinting.shades;
  const showVersions = shades.some((shade) => shade.hasFormula !== false);
  return (
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{text.name}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.brand}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.code}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.kind}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.lastPrice}</Table.ColumnHeaderCell>
          {showVersions && (
            <Table.ColumnHeaderCell data-testid={TEST_IDS.versionsHeader}>
              {text.versions}
            </Table.ColumnHeaderCell>
          )}
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {shades.map((shade) => (
          <ShadeRow
            key={shade.id}
            shade={shade}
            showVersions={showVersions}
            onVersions={onVersions}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
