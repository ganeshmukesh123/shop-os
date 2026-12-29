import { useEffect, useRef, useState } from "react";
import type { IBrand, ITintShade } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import type { IShadeSearch } from "../../../../../shared/hooks/useShadeSearch/types";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ISelectedShade } from "../../../../billing/TintDesk/types";

interface IActiveView {
  query: string;
  brandId: string | undefined;
  isMounted: boolean;
}

interface IApplyAddedOptions {
  added: ISelectedShade;
  existingNotice: string | undefined;
  search: IShadeSearch;
  brands: readonly IBrand[];
  viewRef: { current: IActiveView };
  setNotice: (notice: string | null) => void;
}

function resolveBrandId(added: ISelectedShade, brands: readonly IBrand[]): string | null {
  return added.brandId ?? brands.find((brand) => brand.name === added.brandName)?.id ?? null;
}

function toLibraryShade(added: ISelectedShade, brandId: string | null): ITintShade {
  return {
    id: added.id,
    shadeCode: added.code,
    shadeName: added.name,
    brandId,
    brandName: added.brandName,
    shadeCard: null,
    source: "library",
    customerLabel: null,
    siteLabel: null,
    lastAmountPaise: null,
    hasFormula: false,
  };
}

function refetchMatchedShade(options: {
  shadeCode: string;
  brandId: string | null;
  shadeId: string;
  viewRef: { current: IActiveView };
  onFound: (shade: ITintShade) => void;
}) {
  const { shadeCode, brandId, shadeId, viewRef, onFound } = options;
  const startedQuery = viewRef.current.query;
  const startedBrandId = viewRef.current.brandId;
  const request = brandId ? { query: shadeCode, brandId } : { query: shadeCode };
  call("tint.shades.search", request)
    .then((response) => {
      const currentView = viewRef.current;
      const isSameView =
        currentView.isMounted &&
        currentView.query === startedQuery &&
        currentView.brandId === startedBrandId;
      const matched = response.shades.find((shade) => shade.id === shadeId);
      const canRemember = isSameView && matched !== undefined;
      if (canRemember) {
        onFound(matched);
      }
    })
    .catch(() => undefined);
}

function applyAddedShade(options: IApplyAddedOptions): void {
  const { added, existingNotice, search, brands, viewRef, setNotice } = options;
  const addedBrandId = resolveBrandId(added, brands);
  const isOtherBrand = search.brandId !== undefined && addedBrandId !== search.brandId;
  const isDuplicate = existingNotice !== undefined;

  if (isDuplicate) {
    setNotice(existingNotice);
    const isAlreadyShown = search.shades.some((shade) => shade.id === added.id);
    const shouldRefetch = !isOtherBrand && !isAlreadyShown;
    if (shouldRefetch) {
      refetchMatchedShade({
        shadeCode: added.code,
        brandId: addedBrandId,
        shadeId: added.id,
        viewRef,
        onFound: search.remember,
      });
    }
    return;
  }

  if (isOtherBrand) {
    const shadeLabel = `${added.brandName} ${added.code}`;
    setNotice(fillText(uiText.tinting.shades.addedUnderOtherBrand, { shade: shadeLabel }));
    return;
  }

  setNotice(null);
  search.remember(toLibraryShade(added, addedBrandId));
}

/** Handles inline shade creation, duplicate notices, and brand-filter isolation (spec 020 US5). */
export function useShadeLibraryAdd(search: IShadeSearch, brands: readonly IBrand[]) {
  const [isAdding, setIsAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const viewRef = useRef<IActiveView>({
    query: search.query,
    brandId: search.brandId,
    isMounted: true,
  });
  viewRef.current.query = search.query;
  viewRef.current.brandId = search.brandId;

  useEffect(() => {
    viewRef.current.isMounted = true;
    return () => {
      viewRef.current.isMounted = false;
    };
  }, []);

  const handleAdded = (added: ISelectedShade, existingNotice?: string) => {
    setIsAdding(false);
    applyAddedShade({ added, existingNotice, search, brands, viewRef, setNotice });
  };

  return {
    isAdding,
    notice,
    toggleAdding: () => setIsAdding((open) => !open),
    cancelAdding: () => setIsAdding(false),
    clearNotice: () => setNotice(null),
    handleAdded,
  };
}
