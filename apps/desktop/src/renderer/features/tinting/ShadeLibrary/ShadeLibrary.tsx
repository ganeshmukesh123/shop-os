import { useEffect, useState } from "react";
import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import type { IBrand, ITintShade } from "@shopos/core";
import { call } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useShadeSearch } from "../../../shared/hooks/useShadeSearch";
import { uiText } from "../../../shared/text/strings";
import { AddShadeInline } from "../../billing/TintDesk/AddShadeInline";
import { FormulaVersions } from "./components/FormulaVersions";
import { ShadeTable } from "./components/ShadeTable";
import { SHADE_LIBRARY_TEST_IDS as TEST_IDS } from "./constants";
import { useShadeLibraryAdd } from "./hooks/useShadeLibraryAdd";

const ALL_BRANDS_VALUE = "__all__";

function useBrandOptions(): IBrand[] {
  const [brands, setBrands] = useState<IBrand[]>([]);
  useEffect(() => {
    let isCurrent = true;
    call("catalogue.brands.list", {})
      .then((response) => isCurrent && setBrands(response.brands))
      .catch(() => isCurrent && setBrands([]));
    return () => {
      isCurrent = false;
    };
  }, []);
  return brands;
}

function BrandFilterSelect(props: {
  brandId: string | undefined;
  brands: readonly IBrand[];
  onBrandChange: (brandId: string | undefined) => void;
}) {
  const text = uiText.tinting.shades;
  return (
    <Select.Root
      value={props.brandId ?? ALL_BRANDS_VALUE}
      onValueChange={(value) => props.onBrandChange(value === ALL_BRANDS_VALUE ? undefined : value)}
    >
      <Select.Trigger data-testid={TEST_IDS.brandFilter} />
      <Select.Content>
        <Select.Item data-testid={TEST_IDS.brandOption} value={ALL_BRANDS_VALUE}>
          {text.allBrands}
        </Select.Item>
        {props.brands.map((brand) => (
          <Select.Item key={brand.id} data-testid={TEST_IDS.brandOption} value={brand.id}>
            {brand.name}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

function ShadeFilterBar(props: {
  query: string;
  brandId: string | undefined;
  brands: readonly IBrand[];
  onQueryChange: (value: string) => void;
  onBrandChange: (brandId: string | undefined) => void;
  onToggleAdd: () => void;
}) {
  const text = uiText.tinting.shades;
  return (
    <Flex gap="2" align="end">
      <Flex direction="column" gap="1" flexGrow="1">
        <Text as="label" size="2" weight="medium">
          {text.find}
          <TextField.Root
            data-testid={TEST_IDS.searchInput}
            mt="1"
            size="3"
            value={props.query}
            placeholder={uiText.placeholders.tint.shade}
            onChange={(event) => props.onQueryChange(event.target.value)}
          />
        </Text>
      </Flex>
      <BrandFilterSelect
        brandId={props.brandId}
        brands={props.brands}
        onBrandChange={props.onBrandChange}
      />
      <Button
        data-testid={TEST_IDS.addShadeButton}
        type="button"
        variant="soft"
        onClick={props.onToggleAdd}
      >
        {text.addShade}
      </Button>
    </Flex>
  );
}

function ShadeLibraryResults(props: {
  error: string | null;
  isNoMatch: boolean;
  shades: readonly ITintShade[];
  chosenShade: ITintShade | null;
  onChooseShade: (shadeId: string) => void;
}) {
  const text = uiText.tinting.shades;
  return (
    <>
      {props.error && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={uiText.tinting.errorLabel}
        >
          {props.error}
        </StatusMessage>
      )}
      {props.isNoMatch && <Text color="gray">{text.none}</Text>}
      {props.shades.length > 0 && (
        <ShadeTable shades={props.shades} onVersions={(shade) => props.onChooseShade(shade.id)} />
      )}
      {props.chosenShade && (
        <FormulaVersions key={props.chosenShade.id} shade={props.chosenShade} />
      )}
    </>
  );
}

function ShadeAddSection(props: {
  shadeAdd: ReturnType<typeof useShadeLibraryAdd>;
  brands: readonly IBrand[];
  initialBrandId: string | undefined;
  initialCode: string;
}) {
  const { shadeAdd } = props;
  return (
    <>
      {shadeAdd.notice && (
        <StatusMessage
          testId={TEST_IDS.noticeMessage}
          role="neutral"
          label={uiText.tinting.shades.addShade}
        >
          {shadeAdd.notice}
        </StatusMessage>
      )}
      {shadeAdd.isAdding && (
        <AddShadeInline
          brands={props.brands}
          initialBrandId={props.initialBrandId}
          initialCode={props.initialCode}
          onSaved={shadeAdd.handleAdded}
          onCancel={shadeAdd.cancelAdding}
        />
      )}
    </>
  );
}

/** Shades tab: search, brand filter, add shade, last machine price, conditional formula versions. */
export function ShadeLibrary() {
  const search = useShadeSearch();
  const brands = useBrandOptions();
  const [chosenShadeId, setChosenShadeId] = useState<string | null>(null);
  const shadeAdd = useShadeLibraryAdd(search, brands);
  const chosenShade =
    search.shades.find((shade) => shade.id === chosenShadeId && shade.hasFormula !== false) ?? null;

  const resetAndFilter = (updateFilter: () => void) => {
    setChosenShadeId(null);
    shadeAdd.clearNotice();
    updateFilter();
  };

  return (
    <Flex direction="column" gap="3" pt="3">
      <ShadeFilterBar
        query={search.query}
        brandId={search.brandId}
        brands={brands}
        onQueryChange={(nextQuery) => resetAndFilter(() => search.setQuery(nextQuery))}
        onBrandChange={(nextBrandId) => resetAndFilter(() => search.setBrandId(nextBrandId))}
        onToggleAdd={shadeAdd.toggleAdding}
      />
      <ShadeAddSection
        shadeAdd={shadeAdd}
        brands={brands}
        initialBrandId={search.brandId}
        initialCode={search.query.trim()}
      />
      <ShadeLibraryResults
        error={search.error}
        isNoMatch={search.isNoMatch}
        shades={search.shades}
        chosenShade={chosenShade}
        onChooseShade={setChosenShadeId}
      />
    </Flex>
  );
}
