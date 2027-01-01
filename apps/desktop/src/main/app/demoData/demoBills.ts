import type { PaymentMode } from "@shopos/core";

export interface IDemoBillLine {
  itemName: string;
  /** In the item's own unit, or in `enteredUom` when given (2 rolls = 2_000) */
  quantityMilli: number;
  ratePaise: number;
  lineDiscountPaise?: number;
  enteredUom?: string;
  /** A tinted can, mixed by this shade's current formula */
  shadeName?: string;
  /** A machine-tinted can or tint-only service line, by normalised library shade code (spec 020) */
  machineShadeCode?: string;
}

export interface IDemoBill {
  /** How long before the seed the bill was saved; larger is older */
  hoursAgo: number;
  customerName?: string;
  paymentMode: PaymentMode;
  billDiscountPaise: number;
  lines: readonly IDemoBillLine[];
  cancelReason?: string;
}

/** Eight bills over the last ten days, oldest first, so their numbers run in date order. */
export const DEMO_BILLS: readonly IDemoBill[] = [
  {
    hoursAgo: 219,
    customerName: "Ramesh",
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [
      { itemName: "Apex White 4 L", quantityMilli: 1_000, ratePaise: 170_000 },
      { itemName: "Paint Brush 2 inch", quantityMilli: 2_000, ratePaise: 8_500 },
    ],
  },
  {
    hoursAgo: 195,
    paymentMode: "upi",
    billDiscountPaise: 0,
    lines: [
      { itemName: "LED Bulb 9W", quantityMilli: 6_000, ratePaise: 9_900 },
      { itemName: "Anchor Switch 6A", quantityMilli: 10_000, ratePaise: 3_500 },
    ],
  },
  {
    hoursAgo: 171,
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [
      { itemName: "Wood Screw 1 inch", quantityMilli: 1_500, ratePaise: 18_000 },
      { itemName: "Wire Nails 2 inch", quantityMilli: 2_250, ratePaise: 11_000 },
    ],
  },
  {
    hoursAgo: 147,
    customerName: "Sharma",
    paymentMode: "card",
    billDiscountPaise: 5_000,
    lines: [
      {
        itemName: "Apex Pastel 4 L",
        quantityMilli: 1_000,
        ratePaise: 165_000,
        shadeName: "Sky Blue",
      },
      { itemName: "Primer 1L", quantityMilli: 2_000, ratePaise: 24_000 },
    ],
  },
  {
    hoursAgo: 99,
    customerName: "Walk-in",
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [{ itemName: "Bib Tap Brass 15mm", quantityMilli: 2_000, ratePaise: 42_000 }],
    cancelReason: "Customer returned the taps before leaving",
  },
  {
    hoursAgo: 75,
    customerName: "Khan Electricals",
    paymentMode: "upi",
    billDiscountPaise: 0,
    lines: [
      {
        itemName: "Wire 1.5 sq mm Red",
        quantityMilli: 2_000,
        ratePaise: 2_400,
        enteredUom: "roll",
      },
      {
        itemName: "Havells MCB 32A",
        quantityMilli: 2_000,
        ratePaise: 28_000,
        lineDiscountPaise: 2_000,
      },
    ],
  },
  {
    hoursAgo: 27,
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [{ itemName: "Putty Knife", quantityMilli: 1_000, ratePaise: 6_000 }],
  },
  {
    hoursAgo: 2,
    customerName: "Gupta",
    paymentMode: "upi",
    billDiscountPaise: 0,
    lines: [
      { itemName: "Apex Pastel 1 L", quantityMilli: 2_000, ratePaise: 43_000, shadeName: "Peach" },
      { itemName: "PVC Pipe 1/2 inch 3 m", quantityMilli: 4_000, ratePaise: 18_000 },
    ],
  },
  {
    hoursAgo: 1,
    customerName: "Patel",
    paymentMode: "upi",
    billDiscountPaise: 0,
    lines: [
      {
        itemName: "Apex Pastel 4 L",
        quantityMilli: 1_000,
        ratePaise: 175_000,
        machineShadeCode: "7241",
      },
      {
        itemName: "Tinting",
        quantityMilli: 1_000,
        ratePaise: 18_000,
        machineShadeCode: "8812",
      },
    ],
  },
];

/** Left on the bill screen, unsaved: the app offers it back at the next start. */
export const DEMO_DRAFT_LINES = [
  { itemName: "LED Bulb 9W", unit: "pcs", qty: "4", rate: "99" },
  { itemName: "Teflon Tape", unit: "pcs", qty: "3", rate: "15" },
] as const;
export const DEMO_DRAFT_CUSTOMER = "Verma";
