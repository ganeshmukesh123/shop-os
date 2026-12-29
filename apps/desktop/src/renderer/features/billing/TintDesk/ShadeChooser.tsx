import { useEffect, useId, useState } from "react";
import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { formatRupees, type IBrand, type ITintShade } from "@shopos/core";
import { call } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { AddShadeInline } from "./AddShadeInline";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { ISelectedShade } from "./types";

const ALL_BRANDS_VALUE = "__all__";

interface IShadeChooserProps {
  brands: readonly IBrand[];
  selectedShade: ISelectedShade | null;
  onSelect: (shade: ISelectedShade) => void;
}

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

function useShadeSearch(query: string, brandFilter: string, refreshTick: number) {
  const [shades, setShades] = useState<ITintShade[]>([]);
  useEffect(() => {
    let isCurrent = true;
    const brandId = brandFilter === ALL_BRANDS_VALUE ? undefined : brandFilter;
    call("tint.shades.search", { query: query.trim(), brandId })
      .then((response) => isCurrent && setShades(response.shades))
      .catch(() => isCurrent && setShades([]));
    return () => {
      isCurrent = false;
    };
  }, [query, brandFilter, refreshTick]);
  return shades;
}

function ShadeSearchControls(props: {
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
      <Select.Root value={props.brandFilter} onValueChange={props.onBrandChange}>
        <Select.Trigger data-testid={TEST_IDS.brandFilter} />
        <Select.Content>
          <Select.Item value={ALL_BRANDS_VALUE}>{text.allBrands}</Select.Item>
          {props.brands.map((brand) => (
            <Select.Item key={brand.id} value={brand.id}>
              {brand.name}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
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

function ShadeMatchList(props: {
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
          type="button"
          size="2"
          variant={props.selectedId === shade.id ? "solid" : "soft"}
          onClick={() =>
            props.onSelect({
              id: shade.id,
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

/** Searchable shade picker with brand filter and inline counter shade creation (spec 020 US1/US3). */
export function ShadeChooser({ brands, selectedShade, onSelect }: IShadeChooserProps) {
  const text = uiText.bill.tintDesk;
  const [query, setQuery] = useState("");
  const [brandFilter, setBrandFilter] = useState(ALL_BRANDS_VALUE);
  const [isAdding, setIsAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const shades = useShadeSearch(query, brandFilter, refreshTick);

  const handleAdded = (shade: ISelectedShade, existingNotice?: string) => {
    setIsAdding(false);
    setNotice(existingNotice ?? null);
    setRefreshTick((tick) => tick + 1);
    onSelect(shade);
  };

  return (
    <Flex direction="column" gap="2">
      <ShadeSearchControls
        query={query}
        brandFilter={brandFilter}
        brands={brands}
        onQueryChange={setQuery}
        onBrandChange={setBrandFilter}
        onToggleAdd={() => setIsAdding((open) => !open)}
      />
      {notice && (
        <StatusMessage testId={TEST_IDS.addShadeNotice} role="neutral" label={text.addShadeTitle}>
          {notice}
        </StatusMessage>
      )}
      {isAdding && (
        <AddShadeInline
          brands={brands}
          initialBrandId={brandFilter === ALL_BRANDS_VALUE ? "" : brandFilter}
          initialCode={query.trim()}
          onSaved={handleAdded}
          onCancel={() => setIsAdding(false)}
        />
      )}
      <ShadeMatchList shades={shades} selectedId={selectedShade?.id ?? null} onSelect={onSelect} />
    </Flex>
  );
}
