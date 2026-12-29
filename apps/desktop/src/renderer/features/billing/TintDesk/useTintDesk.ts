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
import { call, messageOf } from "../../../shared/api/api";
import { useFamilyPacks } from "../TintPicker/hooks/useFamilyPacks";
import type { ISelectedShade, TintDeskMode } from "./types";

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

function useLastMachinePrice(shadeId: string | null, targetVariantId: string | null) {
  const [lastPrice, setLastPrice] = useState<IMachineLastPrice | null>(null);
  useEffect(() => {
    const canQuery = shadeId !== null && targetVariantId !== null;
    if (!canQuery) {
      setLastPrice(null);
      return;
    }
    let isCurrent = true;
    call("tint.machine.lastPrice", { shadeId, baseVariantId: targetVariantId })
      .then((result) => isCurrent && setLastPrice(result))
      .catch(() => isCurrent && setLastPrice(null));
    return () => {
      isCurrent = false;
    };
  }, [shadeId, targetVariantId]);
  return lastPrice;
}

function evaluateAmount(amountText: string, plainCanPricePaise: number | null) {
  const parsedPaise = parseRupees(amountText);
  const hasPositiveAmount = parsedPaise !== null && parsedPaise > 0;
  if (!hasPositiveAmount) {
    return { amountPaise: parsedPaise, isBelowPlainPrice: false };
  }
  return checkMachineAmount({ amountPaise: parsedPaise, plainCanPricePaise });
}

function useOptionalPacks(familyId?: string): { packs: IVariant[]; loadError: string | null } {
  const [packs, setPacks] = useState<IVariant[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loaded = useFamilyPacks(familyId ?? "");
  useEffect(() => {
    const hasFamily = Boolean(familyId);
    if (!hasFamily) {
      setPacks([]);
      setLoadError(null);
      return;
    }
    setPacks(loaded.packs);
    setLoadError(loaded.loadError);
  }, [familyId, loaded.packs, loaded.loadError]);
  return { packs, loadError };
}

function targetVariantForMode(mode: TintDeskMode, pack: IVariant | null): string | null {
  if (mode === "plain") {
    return null;
  }
  return mode === "tint_only" ? TINTING_SYSTEM_KEY : (pack?.id ?? null);
}

/** State, pack loading, last-price pre-fill, and amount validation for TintDesk (spec 020 M3). */
export function useTintDesk(familyId?: string, initialMode: TintDeskMode = "tinted") {
  const [mode, setMode] = useState<TintDeskMode>(familyId ? initialMode : "tint_only");
  const { packs, loadError } = useOptionalPacks(familyId);
  const brands = useShopBrands();
  const [packId, setPackId] = useState("");
  const [selectedShade, setSelectedShade] = useState<ISelectedShade | null>(null);
  const [amountText, setAmountText] = useState("");
  const [hasTypedAmount, setHasTypedAmount] = useState(false);

  const selectedPack = packs.find((pack) => pack.id === packId) ?? packs[0] ?? null;
  const lastPrice = useLastMachinePrice(
    selectedShade?.id ?? null,
    targetVariantForMode(mode, selectedPack),
  );
  useEffect(() => {
    const shouldPrefill = lastPrice !== null && !hasTypedAmount;
    if (shouldPrefill) {
      setAmountText(paiseToInput(lastPrice.amountPaise));
    }
  }, [lastPrice, hasTypedAmount]);

  const plainPricePaise = mode === "tinted" ? (selectedPack?.sellingPricePaise ?? null) : null;
  const amountCheck = evaluateAmount(amountText, plainPricePaise);
  const changeAmount = (nextValue: string) => {
    setHasTypedAmount(nextValue.trim().length > 0);
    setAmountText(nextValue);
  };
  const selectShade = (shade: ISelectedShade) => {
    setSelectedShade(shade);
    setHasTypedAmount(false);
  };
  const changeMode = (nextMode: TintDeskMode) => {
    setMode(nextMode);
    setHasTypedAmount(false);
  };

  return {
    mode,
    packs,
    brands,
    loadError: loadError ? messageOf(loadError) : null,
    selectedPack,
    selectedShade,
    amountText,
    ...amountCheck,
    plainPricePaise,
    lastPrice,
    setPackId,
    changeMode,
    selectShade,
    changeAmount,
  };
}
