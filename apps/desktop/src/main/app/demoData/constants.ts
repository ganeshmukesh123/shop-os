import type { IDemoSimpleItem } from "./types";

/**
 * The demo shop of `pnpm dev:demo`: a small hardware and paint shop. Money is paise, quantity is
 * thousandths (12.5 kg = 12_500). Names are what the screens show and what the seed looks up by.
 */
export const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
export const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

export const DEMO_CATEGORY_NAMES = ["Paint", "Plumbing", "Electrical", "Hardware"] as const;
export const DEMO_BRAND_NAMES = ["Asian Paints", "Supreme", "Havells", "Anchor"] as const;

export const DEMO_SIMPLE_ITEMS: readonly IDemoSimpleItem[] = [
  { name: "Anchor Switch 6A", unit: "pcs", pricePaise: 3_500, openingQtyMilli: 200_000 },
  // A lookalike of the line above, for the duplicates and merge screens
  { name: "Anchor switch 6 A", unit: "pcs", pricePaise: 3_500, openingQtyMilli: 15_000 },
  { name: "Havells MCB 32A", unit: "pcs", pricePaise: 28_000, openingQtyMilli: 25_000 },
  { name: "LED Bulb 9W", unit: "pcs", pricePaise: 9_900, openingQtyMilli: 60_000 },
  { name: "Extension Board 4 Socket", unit: "pcs", pricePaise: 34_900, openingQtyMilli: 8_000 },
  { name: "Bib Tap Brass 15mm", unit: "pcs", pricePaise: 42_000, openingQtyMilli: 12_000 },
  { name: "Ball Valve 1 inch", unit: "pcs", pricePaise: 26_000, openingQtyMilli: 10_000 },
  { name: "Teflon Tape", unit: "pcs", pricePaise: 1_500, openingQtyMilli: 150_000 },
  { name: "Solvent Cement 100ml", unit: "pcs", pricePaise: 9_500, openingQtyMilli: 30_000 },
  { name: "Wood Screw 1 inch", unit: "kg", pricePaise: 18_000, openingQtyMilli: 12_500 },
  { name: "Wire Nails 2 inch", unit: "kg", pricePaise: 11_000, openingQtyMilli: 20_000 },
  { name: "Padlock 50mm", unit: "pcs", pricePaise: 65_000, openingQtyMilli: 6_000 },
  { name: "Door Hinge 4 inch", unit: "pair", pricePaise: 12_000, openingQtyMilli: 40_000 },
  { name: "Sandpaper Sheet 120", unit: "pcs", pricePaise: 1_200, openingQtyMilli: 300_000 },
  { name: "Paint Brush 2 inch", unit: "pcs", pricePaise: 8_500, openingQtyMilli: 25_000 },
  // No stock: selling it shows the negative-stock warning
  { name: "Putty Knife", unit: "pcs", pricePaise: 6_000, openingQtyMilli: 0 },
  { name: "Wall Putty 20kg", unit: "pcs", pricePaise: 85_000, openingQtyMilli: 10_000 },
  { name: "Primer 1L", unit: "pcs", pricePaise: 24_000, openingQtyMilli: 14_000 },
  { name: "Wood Adhesive 1kg", unit: "pcs", pricePaise: 38_000, openingQtyMilli: 7_000 },
  { name: "Cable Tie Pack", unit: "pcs", pricePaise: 4_500, openingQtyMilli: 50_000 },
  { name: "Tube Light 40W", unit: "pcs", pricePaise: 18_000, openingQtyMilli: 3_000 },
];

/** Discontinued, for the "show inactive" filter and reactivate. */
export const DEMO_INACTIVE_ITEM_NAME = "Tube Light 40W";

/** Stock received after opening, and one shelf count (the adjust-stock flow). */
export const DEMO_STOCK_RECEIPTS = [
  { itemName: "LED Bulb 9W", quantityMilli: 24_000, note: "Received from supplier" },
  { itemName: "Primer 1L", quantityMilli: 6_000, note: "Received from supplier" },
] as const;
export const DEMO_SHELF_COUNT = {
  itemName: "Sandpaper Sheet 120",
  quantityMilli: 280_000,
  note: "Counted on the shelf",
} as const;

const SHARED_BARCODE = "8901234500042";
export const DEMO_BARCODES = [
  { itemName: "Apex White 1 L", code: "8901234500011", source: "manufacturer" },
  { itemName: "Apex Pastel 4 L", code: "8901234500028", source: "manufacturer" },
  { itemName: "LED Bulb 9W", code: "8901234500035", source: "manufacturer" },
  { itemName: "Teflon Tape", code: "SHOP-0001", source: "shop_label" },
  // One code on two items: the data-issues screen lists it
  { itemName: "Anchor Switch 6A", code: SHARED_BARCODE, source: "manufacturer" },
  { itemName: "Anchor switch 6 A", code: SHARED_BARCODE, source: "manufacturer" },
] as const;

export const DEMO_SEARCH_NAMES = [
  { itemName: "Bib Tap Brass 15mm", name: "nal", language: "hinglish", kind: "trade" },
  { itemName: "Wire Nails 2 inch", name: "keel", language: "hinglish", kind: "trade" },
  { itemName: "Wall Putty 20kg", name: "पुट्टी", language: "hi", kind: "alias" },
] as const;

/** Tint charge per can, by pack size: ₹15 on a 1 L can, ₹40 on a 4 L can. */
export const DEMO_TINT_CHARGES = [
  { declaredQtyMilli: 1_000, declaredUom: "litre", chargePaise: 1_500 },
  { declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 4_000 },
] as const;

/** A roll of wire is 90 m. */
export const WIRE_ROLL_METRES_MILLI = 90_000;
