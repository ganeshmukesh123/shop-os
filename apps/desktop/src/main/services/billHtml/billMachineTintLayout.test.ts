import type { IBill, IBillLine, IShopProfile } from "@shopos/core";
import { renderBillHtml } from "./billHtml";

/** Spec 020 T020 (US1, US2): printed bill HTML for machine-tinted cans and tint-only lines. */
const PROFILE: IShopProfile = {
  name: "Prabhat Paint & Hardware",
  address: "12 Main Road",
  phone: "9876543210",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "Thank you for shopping",
  receiptWidth: "80mm",
  backupFolder: "",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
};

const BILL: IBill = {
  id: "bill-1",
  number: "C1/26-27/000042",
  seriesCode: "C1",
  seq: 42,
  billDate: "2026-12-29T10:15:00",
  customerName: "Suresh Painter",
  docTitle: "Estimate",
  paymentMode: "upi",
  linesTotalPaise: 308_000,
  billDiscountPaise: 0,
  roundOffPaise: 0,
  grandTotalPaise: 308_000,
  status: "posted",
  cancelReason: null,
  cancelledAt: null,
};

function makeLine(overrides: Partial<IBillLine>): IBillLine {
  return {
    id: "line-1",
    billId: "bill-1",
    lineNo: 1,
    itemId: "var-1",
    itemNameSnapshot: "Apex Ultima Base 1 4 L",
    unitSnapshot: "pcs",
    quantityMilli: 2_000,
    ratePaise: 145_000,
    lineDiscountPaise: 0,
    amountPaise: 290_000,
    ...overrides,
  };
}

describe("machine-tinted bill print layout (spec 020 T020)", () => {
  it("prints brand, shade code, shade name, and Non-returnable for tinted cans and tint-only", () => {
    const lines: IBillLine[] = [
      makeLine({
        lineNo: 1,
        isReturnable: false,
        tintShade: { brand: "Asian Paints", code: "7241", name: "Magnolia Mist" },
      }),
      makeLine({
        id: "line-2",
        lineNo: 2,
        itemNameSnapshot: "Tinting",
        quantityMilli: 1_000,
        ratePaise: 18_000,
        amountPaise: 18_000,
        isReturnable: false,
        tintShade: { brand: "Berger", code: "4P0912", name: "4P0912" },
      }),
      makeLine({
        id: "line-3",
        lineNo: 3,
        itemNameSnapshot: "4 in Brush",
        quantityMilli: 1_000,
        ratePaise: 15_000,
        amountPaise: 15_000,
        isReturnable: true,
        tintShade: null,
      }),
    ];

    const html = renderBillHtml(BILL, lines, PROFILE, "receipt");

    expect(html).toContain("Asian Paints 7241 — Magnolia Mist");
    expect(html).toContain("Non-returnable (tinted)");
    expect(html).toContain("Berger 4P0912");
    expect(html).not.toContain("4P0912 — 4P0912");
    expect(html).toContain("4 in Brush");
  });
});
