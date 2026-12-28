import { Button, Table } from "@radix-ui/themes";
import type { ITintShade } from "@shopos/core";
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

/** One row per shade: name, code, and library or whose custom shade (spec 002 T066). */
export function ShadeTable({ shades, onVersions }: IShadeTableProps) {
  const text = uiText.tinting.shades;
  return (
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{text.name}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.code}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.kind}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.versions}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {shades.map((shade) => (
          <Table.Row key={shade.id}>
            <Table.RowHeaderCell data-testid={TEST_IDS.nameRowHeader}>
              {shade.shadeName}
            </Table.RowHeaderCell>
            <Table.Cell data-testid={TEST_IDS.codeCell}>{shade.shadeCode}</Table.Cell>
            <Table.Cell data-testid={TEST_IDS.kindCell}>{kindOf(shade)}</Table.Cell>
            <Table.Cell>
              <Button
                data-testid={TEST_IDS.versionsButton}
                size="1"
                variant="soft"
                aria-label={`${text.versions}: ${shade.shadeName}`}
                onClick={() => onVersions(shade)}
              >
                {text.versions}
              </Button>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
