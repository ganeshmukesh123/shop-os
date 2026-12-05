/** The Tinting screen (spec 002 T066). {label} is filled in. */
export const tintingText = {
  title: "Tinting",
  chargesTab: "Tint charges",
  shadesTab: "Shades",
  charges: {
    description:
      "The charge added to a tinted can, by its size. A shade with its own price adds none.",
    packSize: "Pack size",
    unit: "Unit",
    unitLabels: { litre: "Litre", ml: "ml", kg: "kg" } as Record<string, string>,
    charge: "Charge (₹)",
    addRow: "Add a pack size",
    remove: "Remove",
    save: "Save charges",
    saved: "Tint charges saved",
    retry: "Try again",
    incomplete: "Give every row a pack size and a charge in rupees.",
  },
  shades: {
    find: "Find a shade",
    name: "Shade",
    code: "Code",
    kind: "Kind",
    library: "Library",
    customFor: "Custom: {label}",
    none: "No shade matches.",
  },
  errorLabel: "Error",
};
