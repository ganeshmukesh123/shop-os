import { useState } from "react";
import { TintDesk } from "../../../TintDesk";
import { TintPicker } from "../../../TintPicker";
import { VariantGrid } from "../../../VariantGrid";
import type { IFamilyPickerProps } from "./types";

/**
 * A family chosen in the bill search: a base paint opens the machine-tint desk (spec 020 M3), with
 * "Mix by formula" reaching the formula TintPicker (research D7); other families open VariantGrid.
 */
export function FamilyPicker({
  row,
  customerName,
  onClose,
  onPickItem,
  onPickTinted,
}: IFamilyPickerProps) {
  const [useFormulaFlow, setUseFormulaFlow] = useState(false);
  const isBasePaint = row.familyKind === "base_paint";
  if (!isBasePaint) {
    return (
      <VariantGrid
        familyId={row.id}
        title={row.displayName}
        onClose={onClose}
        onPick={onPickItem}
      />
    );
  }
  if (useFormulaFlow) {
    return (
      <TintPicker
        familyId={row.id}
        title={row.displayName}
        customerName={customerName}
        onClose={onClose}
        onAdd={onPickTinted}
      />
    );
  }
  return (
    <TintDesk
      familyId={row.id}
      title={row.displayName}
      onClose={onClose}
      onAddPlain={onPickItem}
      onAddTinted={onPickTinted}
      onOpenFormula={() => setUseFormulaFlow(true)}
    />
  );
}
