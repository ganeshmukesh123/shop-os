import type { AxisKey } from "@shopos/core";

/**
 * The grey hint inside each text box. A label stays beside the box; "e.g." marks an example, so it
 * is not read as a filled value. Braces here are shown as typed: none of these is filled in.
 */
export const placeholderText = {
  settings: {
    name: "e.g. Sharma Hardware",
    address: "e.g. Main Road, near bus stand",
    phone: "10-digit mobile number",
    series: "e.g. C1",
    template: "e.g. {series}/{fy}/{seq}",
    footer: "e.g. Thank you, visit again",
    docTitle: "e.g. Estimate",
    timeZone: "e.g. Asia/Kolkata",
  },
  item: {
    name: "e.g. Door hinge 4 inch",
    price: "e.g. 120 or 49.50",
    customUnit: "e.g. bundle",
    adjustQuantity: "e.g. 5 or 2.5",
    adjustNote: "e.g. 2 pieces damaged",
  },
  bill: { customer: "e.g. Ramesh Kumar", qty: "Qty", rate: "Rate", discount: "0" },
  family: {
    name: "e.g. Wall emulsion",
    petroleumClass: "Choose class",
    declaredQty: "e.g. 4 or 0.5",
    declaredUom: "Choose unit",
    tradeLabel: "e.g. 4 L",
    warranty: "e.g. 12",
    variantPrice: "e.g. 120",
    variantOpening: "0",
    hsn: "4, 6 or 8 digits",
  },
  axisExamples: {
    size: "e.g. 1 inch, 2 inch",
    gauge: "e.g. 18, 20",
    shade: "e.g. White, Ivory",
    pack_size: "e.g. 1 L, 4 L, 20 L",
    colour: "e.g. Red, Black",
    length: "e.g. 1 m, 3 m",
    rating: "e.g. 6 A, 16 A",
    brand: "e.g. Brand A, Brand B",
    class: "e.g. B, C",
    base_type: "e.g. White, Pastel",
  } satisfies Record<AxisKey, string> as Record<string, string>,
  names: { searchName: "New search name, e.g. kabza", barcode: "New barcode: scan or type" },
  merge: {
    survivor: "Type an item name",
    reason: "e.g. same item entered twice",
    reverseReason: "Reason, e.g. different items",
  },
  dataIssues: { note: "What was done" },
  labels: { findItem: "Type an item name" },
  bills: { cancelReason: "e.g. wrong item billed" },
  tint: {
    shade: "Shade name or code",
    colorant: "Colorant name",
    shadeName: "e.g. Sky blue, drawing room",
    customer: "e.g. Ramesh Kumar",
    site: "e.g. Flat 302",
    colorantAmount: "ml, e.g. 12",
    packSize: "Pack size, e.g. 4",
    charge: "Charge ₹, e.g. 60",
  },
};
