import type { FamilyKind, PetroleumClass, IVariant } from "@shopos/core";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";

export const hasPaintFields = (kind: FamilyKind) => kind !== "general";

export function formatPetroleumClass(petroleumClass: PetroleumClass | null): string {
  const paint = uiText.family.paint;
  if (petroleumClass === null) return uiText.editFamily.noValue;
  return petroleumClass === "NA"
    ? paint.notPetroleum
    : fillText(paint.classLabel, { petroleumClass });
}

export function existingValuesByAxis(
  axisKeys: readonly string[],
  variants: readonly IVariant[],
): Record<string, string[]> {
  const valuesOf = (key: string) => [
    ...new Set(variants.map((variant) => variant.axes[key] ?? "").filter(Boolean)),
  ];
  return Object.fromEntries(axisKeys.map((key) => [key, valuesOf(key)]));
}
