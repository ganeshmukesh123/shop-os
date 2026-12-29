import { useEffect, useState } from "react";
import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import type { IBrand, ITintShade } from "@shopos/core";
import { call } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useShadeSearch } from "../../../shared/hooks/useShadeSearch";
import { uiText } from "../../../shared/text/strings";
import { AddShadeInline } from "../../billing/TintDesk/AddShadeInline";
import type { ISelectedShade } from "../../billing/TintDesk/types";
import { FormulaVersions } from "./components/FormulaVersions";
import { ShadeTable } from "./components/ShadeTable";
import { SHADE_LIBRARY_TEST_IDS as TEST_IDS } from "./constants";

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

function toLibraryShade(added: ISelectedShade, brandId: string | undefined): ITintShade {
  return {
    id: added.id,
    shadeCode: added.code,
    shadeName: added.name,
    brandId: brandId ?? null,
    brandName: added.brandName,
    shadeCard: null,
    source: "library",
    customerLabel: null,
    siteLabel: null,
    lastAmountPaise: null,
    hasFormula: false,
  };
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
      <Select.Root
        value={props.brandId ?? ALL_BRANDS_VALUE}
        onValueChange={(value) =>
          props.onBrandChange(value === ALL_BRANDS_VALUE ? undefined : value)
        }
      >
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

/** Shades tab: search, brand filter, add shade, last machine price, conditional formula versions. */
export function ShadeLibrary() {
  const text = uiText.tinting.shades;
  const search = useShadeSearch();
  const brands = useBrandOptions();
  const [chosen, setChosen] = useState<ITintShade | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const hasAnyFormula = search.shades.some((shade) => shade.hasFormula !== false);

  const handleAdded = (added: ISelectedShade) => {
    setIsAdding(false);
    search.remember(toLibraryShade(added, search.brandId));
  };

  return (
    <Flex direction="column" gap="3" pt="3">
      <ShadeFilterBar
        query={search.query}
        brandId={search.brandId}
        brands={brands}
        onQueryChange={search.setQuery}
        onBrandChange={search.setBrandId}
        onToggleAdd={() => setIsAdding((open) => !open)}
      />
      {isAdding && (
        <AddShadeInline
          brands={brands}
          initialBrandId={search.brandId}
          initialCode={search.query.trim()}
          onSaved={handleAdded}
          onCancel={() => setIsAdding(false)}
        />
      )}
      {search.error && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={uiText.tinting.errorLabel}
        >
          {search.error}
        </StatusMessage>
      )}
      {search.isNoMatch && <Text color="gray">{text.none}</Text>}
      {search.shades.length > 0 && <ShadeTable shades={search.shades} onVersions={setChosen} />}
      {chosen && hasAnyFormula && <FormulaVersions key={chosen.id} shade={chosen} />}
    </Flex>
  );
}
