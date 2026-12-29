import { useEffect, useState } from "react";
import {
  TINTING_SYSTEM_KEY,
  checkMachineAmount,
  paiseToInput,
  parseRupees,
  type IBrand,
  type IMachineLastPrice,
  type IVariant,
} from "@shopos/core";
import { call } from "../../../shared/api/api";
import { useFamilyPacks } from "../TintPicker/hooks/useFamilyPacks";
import type { ISelectedShade, TintDeskMode } from "./types";

interface IPriceLookup {
  key: string;
  price: IMachineLastPrice | null;
}

interface IUserAmount {
  key: string | null;
  text: string;
}

function useShopBrands(): IBrand[] {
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

function lookupKeyFor(shadeId: string | null, targetVariantId: string | null): string | null {
  const isReady = shadeId !== null && targetVariantId !== null;
  return isReady ? `${shadeId}::${targetVariantId}` : null;
}

function useLastMachinePrice(
  shadeId: string | null,
  targetVariantId: string | null,
): IMachineLastPrice | null {
  const [lookup, setLookup] = useState<IPriceLookup | null>(null);
  const priceKey = lookupKeyFor(shadeId, targetVariantId);

  useEffect(() => {
    const isMissingTarget = shadeId === null || targetVariantId === null || priceKey === null;
    if (isMissingTarget) {
      return;
    }
    let isCurrent = true;
    call("tint.machine.lastPrice", { shadeId, baseVariantId: targetVariantId })
      .then((result) => isCurrent && setLookup({ key: priceKey, price: result }))
      .catch(() => isCurrent && setLookup({ key: priceKey, price: null }));
    return () => {
      isCurrent = false;
    };
  }, [priceKey, shadeId, targetVariantId]);

  const matchesCurrentKey = priceKey !== null && lookup?.key === priceKey;
  return matchesCurrentKey ? lookup.price : null;
}

function evaluateAmount(amountText: string, plainCanPricePaise: number | null) {
  const parsedPaise = parseRupees(amountText);
  const hasPositiveAmount = parsedPaise !== null && parsedPaise > 0;
  if (hasPositiveAmount) {
    return checkMachineAmount({ amountPaise: parsedPaise, plainCanPricePaise });
  }
  return { amountPaise: parsedPaise, isBelowPlainPrice: false };
}

function targetVariantForMode(mode: TintDeskMode, pack: IVariant | null): string | null {
  if (mode === "plain") {
    return null;
  }
  return mode === "tint_only" ? TINTING_SYSTEM_KEY : (pack?.id ?? null);
}

function resolveAmountText(
  userAmount: IUserAmount | null,
  priceKey: string | null,
  lastPrice: IMachineLastPrice | null,
): string {
  const hasUserInputForKey = userAmount !== null && userAmount.key === priceKey;
  if (hasUserInputForKey) {
    return userAmount.text;
  }
  return lastPrice !== null ? paiseToInput(lastPrice.amountPaise) : "";
}

function carryPendingAmount(
  current: IUserAmount | null,
  previousShadeId: string | null,
  nextShadeId: string | null,
  targetVariantId: string | null,
): IUserAmount | null {
  const isFirstSelectionWithPendingInput =
    previousShadeId === null &&
    nextShadeId !== null &&
    current !== null &&
    current.key === null &&
    current.text.trim().length > 0;
  if (isFirstSelectionWithPendingInput) {
    return { key: lookupKeyFor(nextShadeId, targetVariantId), text: current.text };
  }
  return null;
}

function useDeskSelection(packs: readonly IVariant[], defaultMode: TintDeskMode) {
  const [mode, setMode] = useState<TintDeskMode>(defaultMode);
  const [packId, setPackId] = useState("");
  const [selectedShade, setSelectedShade] = useState<ISelectedShade | null>(null);
  const [userAmount, setUserAmount] = useState<IUserAmount | null>(null);

  const selectedPack = packs.find((pack) => pack.id === packId) ?? packs[0] ?? null;
  const targetVariantId = targetVariantForMode(mode, selectedPack);
  const selectPack = (nextPackId: string) => {
    if (nextPackId !== selectedPack?.id) {
      setPackId(nextPackId);
      setUserAmount(null);
    }
  };
  const selectShade = (shade: ISelectedShade | null) => {
    const previousShadeId = selectedShade?.id ?? null;
    const nextShadeId = shade?.id ?? null;
    if (nextShadeId !== previousShadeId) {
      setSelectedShade(shade);
      setUserAmount((current) =>
        carryPendingAmount(current, previousShadeId, nextShadeId, targetVariantId),
      );
    }
  };
  const changeMode = (nextMode: TintDeskMode) => {
    if (nextMode !== mode) {
      setMode(nextMode);
      setUserAmount(null);
    }
  };

  return {
    mode,
    selectedPack,
    selectedShade,
    userAmount,
    setUserAmount,
    selectPack,
    selectShade,
    changeMode,
  };
}

/** State, pack loading, keyed last-price pre-fill, and amount validation for TintDesk (spec 020 M3). */
export function useTintDesk(familyId?: string, initialMode: TintDeskMode = "tinted") {
  const family = useFamilyPacks(familyId ?? "");
  const brands = useShopBrands();
  const selection = useDeskSelection(family.packs, familyId ? initialMode : "tint_only");

  const targetVariantId = targetVariantForMode(selection.mode, selection.selectedPack);
  const shadeId = selection.selectedShade?.id ?? null;
  const priceKey = lookupKeyFor(shadeId, targetVariantId);
  const lastPrice = useLastMachinePrice(shadeId, targetVariantId);
  const amountText = resolveAmountText(selection.userAmount, priceKey, lastPrice);
  const plainPricePaise =
    selection.mode === "tinted" ? (selection.selectedPack?.sellingPricePaise ?? null) : null;

  return {
    mode: selection.mode,
    packs: family.packs,
    familyBrandId: family.brandId,
    isFamilyLoading: family.isLoading,
    brands,
    loadError: family.loadError,
    selectedPack: selection.selectedPack,
    selectedShade: selection.selectedShade,
    amountText,
    ...evaluateAmount(amountText, plainPricePaise),
    plainPricePaise,
    lastPrice,
    setPackId: selection.selectPack,
    changeMode: selection.changeMode,
    selectShade: selection.selectShade,
    changeAmount: (nextValue: string) =>
      selection.setUserAmount({ key: priceKey, text: nextValue }),
  };
}
