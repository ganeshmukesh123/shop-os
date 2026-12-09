/** The Items screen's family row and grid (spec 021 US3, contracts/items-screen.md). */
export const familyRowText = {
  open: "Open {name}",
  close: "Close {name}",
  familyWord: "Family",
  itemCount: "{count} items",
  needsCorrection: "{count} needs correction",
  mixedUnits: "mixed units",
  priceRange: "{min} – {max}",
  editFamily: "Edit family",
  noItem: "None",
  needsCorrectionWord: "Needs correction",
  cellLabel: "{item}: {price}, {stock}",
  gridHint:
    "Each cell is one item. Arrow keys move, A adjusts stock, Enter edits, the menu key or a right-click for the rest.",
  /** Words for each attribute's count: "3 base paints × 2 sizes" */
  axisWords: {
    size: { one: "size", many: "sizes" },
    gauge: { one: "gauge", many: "gauges" },
    shade: { one: "shade", many: "shades" },
    pack_size: { one: "pack size", many: "pack sizes" },
    colour: { one: "colour", many: "colours" },
    length: { one: "length", many: "lengths" },
    rating: { one: "rating", many: "ratings" },
    brand: { one: "brand", many: "brands" },
    class: { one: "class", many: "classes" },
    base_type: { one: "base paint", many: "base paints" },
  } as Record<string, { one: string; many: string }>,
};
