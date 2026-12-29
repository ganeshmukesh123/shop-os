import { useId } from "react";
import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { formatRupees, type IBrand, type ITintShade } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { ISelectedShade } from "./types";

export const ALL_BRANDS_VALUE = "__all__";

function formatShadeButtonLabel(shade: ITintShade): string {
  const prefix = shade.brandName ? `${shade.brandName} · ` : "";
  const title =
    shade.shadeName !== shade.shadeCode
      ? `${shade.shadeCode} — ${shade.shadeName}`
      : shade.shadeCode;
  const hasLastPrice = shade.lastAmountPaise !== null && shade.lastAmountPaise !== undefined;
  const priceSuffix = hasLastPrice ? ` (${formatRupees(shade.lastAmountPaise!)})` : "";
  return `${prefix}${title}${priceSuffix}`;
}

function BrandFilterSelect(props: {
  brandFilter: string;
  brands: readonly IBrand[];
  onBrandChange: (value: string) => void;
}) {
  const text = uiText.bill.tintDesk;
  return (
    <Select.Root value={props.brandFilter} onValueChange={props.onBrandChange}>
      <Select.Trigger data-testid={TEST_IDS.brandFilter} />
      <Select.Content>
        <Select.Item data-testid={TEST_IDS.brandFilterOption} value={ALL_BRANDS_VALUE}>
          {text.allBrands}
        </Select.Item>
        {props.brands.map((brand) => (
          <Select.Item data-testid={TEST_IDS.brandFilterOption} key={brand.id} value={brand.id}>
            {brand.name}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

/** Search input, brand filter dropdown, and Add shade toggle for ShadeChooser. */
export function ShadeSearchControls(props: {
  query: string;
  brandFilter: string;
  brands: readonly IBrand[];
  onQueryChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onToggleAdd: () => void;
}) {
  const text = uiText.bill.tintDesk;
  const searchId = useId();
  return (
    <Flex gap="2" align="end">
      <Flex direction="column" gap="1" flexGrow="1">
        <Text as="label" htmlFor={searchId} size="2" weight="medium">
          {text.shadeSearchLabel}
        </Text>
        <TextField.Root
          id={searchId}
          data-testid={TEST_IDS.shadeSearchInput}
          placeholder={text.shadeSearchPlaceholder}
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
        />
      </Flex>
      <BrandFilterSelect
        brandFilter={props.brandFilter}
        brands={props.brands}
        onBrandChange={props.onBrandChange}
      />
      <Button
        data-testid={TEST_IDS.openAddShadeButton}
        type="button"
        variant="soft"
        onClick={props.onToggleAdd}
      >
        {text.addShadeButton}
      </Button>
    </Flex>
  );
}

/** Matching shade buttons or an empty-state message. */
export function ShadeMatchList(props: {
  shades: readonly ITintShade[];
  selectedId: string | null;
  onSelect: (shade: ISelectedShade) => void;
}) {
  const text = uiText.bill.tintDesk;
  const hasMatches = props.shades.length > 0;
  if (!hasMatches) {
    return (
      <Text data-testid={TEST_IDS.noShadesText} size="2" color="gray">
        {text.noShadesFound}
      </Text>
    );
  }
  return (
    <Flex gap="2" wrap="wrap">
      {props.shades.map((shade) => (
        <Button
          key={shade.id}
          data-testid={TEST_IDS.shadeOption}
          aria-pressed={props.selectedId === shade.id}
          type="button"
          size="2"
          variant={props.selectedId === shade.id ? "solid" : "soft"}
          onClick={() =>
            props.onSelect({
              id: shade.id,
              brandId: shade.brandId,
              brandName: shade.brandName ?? "Custom",
              code: shade.shadeCode,
              name: shade.shadeName,
            })
          }
        >
          {formatShadeButtonLabel(shade)}
        </Button>
      ))}
    </Flex>
  );
}
