import { useEffect, useState } from "react";
import { Flex } from "@radix-ui/themes";
import type { IBrand, ITintShade } from "@shopos/core";
import { call } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { AddShadeInline } from "./AddShadeInline";
import { ALL_BRANDS_VALUE, ShadeMatchList, ShadeSearchControls } from "./ShadeListControls";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { ISelectedShade } from "./types";

interface IShadeChooserProps {
  brands: readonly IBrand[];
  defaultBrandId: string | null;
  isBrandReady: boolean;
  selectedShade: ISelectedShade | null;
  onSelect: (shade: ISelectedShade | null) => void;
}

function useShadeSearch(
  query: string,
  brandFilter: string,
  refreshTick: number,
  isBrandReady: boolean,
) {
  const [shades, setShades] = useState<ITintShade[]>([]);
  useEffect(() => {
    const isWaitingForBrand = isBrandReady === false;
    if (isWaitingForBrand) {
      return;
    }
    let isCurrent = true;
    const brandId = brandFilter === ALL_BRANDS_VALUE ? undefined : brandFilter;
    call("tint.shades.search", { query: query.trim(), brandId })
      .then((response) => isCurrent && setShades(response.shades))
      .catch(() => isCurrent && setShades([]));
    return () => {
      isCurrent = false;
    };
  }, [query, brandFilter, refreshTick, isBrandReady]);
  return shades;
}

function isSelectionIncompatible(nextBrand: string, selectedShade: ISelectedShade | null): boolean {
  return (
    nextBrand !== ALL_BRANDS_VALUE && selectedShade !== null && selectedShade.brandId !== nextBrand
  );
}

function useShadeChooserState(props: IShadeChooserProps) {
  const [query, setQuery] = useState("");
  const [chosenBrandFilter, setChosenBrandFilter] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const brandFilter = chosenBrandFilter ?? props.defaultBrandId ?? ALL_BRANDS_VALUE;
  const shades = useShadeSearch(query, brandFilter, refreshTick, props.isBrandReady);
  const initialAddBrandId =
    brandFilter === ALL_BRANDS_VALUE ? (props.defaultBrandId ?? "") : brandFilter;

  const handleBrandChange = (nextBrand: string) => {
    setChosenBrandFilter(nextBrand);
    if (isSelectionIncompatible(nextBrand, props.selectedShade)) {
      props.onSelect(null);
    }
  };
  const handleAdded = (shade: ISelectedShade, existingNotice?: string) => {
    setIsAdding(false);
    setNotice(existingNotice ?? null);
    if (isSelectionIncompatible(brandFilter, shade) && shade.brandId !== null) {
      setChosenBrandFilter(shade.brandId);
    }
    setRefreshTick((tick) => tick + 1);
    props.onSelect(shade);
  };

  return {
    query,
    setQuery,
    brandFilter,
    shades,
    isAdding,
    setIsAdding,
    notice,
    initialAddBrandId,
    handleBrandChange,
    handleAdded,
  };
}

/** Searchable shade picker with family-brand default, brand filter, and inline creation (spec 020 FR-011). */
export function ShadeChooser(props: IShadeChooserProps) {
  const state = useShadeChooserState(props);
  return (
    <Flex direction="column" gap="2">
      <ShadeSearchControls
        query={state.query}
        brandFilter={state.brandFilter}
        brands={props.brands}
        onQueryChange={state.setQuery}
        onBrandChange={state.handleBrandChange}
        onToggleAdd={() => state.setIsAdding((open) => !open)}
      />
      {state.notice && (
        <StatusMessage
          testId={TEST_IDS.addShadeNotice}
          role="neutral"
          label={uiText.bill.tintDesk.addShadeTitle}
        >
          {state.notice}
        </StatusMessage>
      )}
      {state.isAdding && (
        <AddShadeInline
          brands={props.brands}
          initialBrandId={state.initialAddBrandId}
          initialCode={state.query.trim()}
          onSaved={state.handleAdded}
          onCancel={() => state.setIsAdding(false)}
        />
      )}
      <ShadeMatchList
        shades={state.shades}
        selectedId={props.selectedShade?.id ?? null}
        onSelect={props.onSelect}
      />
    </Flex>
  );
}
