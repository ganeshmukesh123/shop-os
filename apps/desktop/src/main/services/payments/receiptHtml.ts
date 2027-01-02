import {
  formatRupees,
  type IPaymentRecord,
  type IShopProfile,
  type PrintTarget,
} from "@shopos/core";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Black-on-white printable payment receipt HTML (spec 004 T030 & T046). */
export function renderReceiptHtml(
  payment: IPaymentRecord,
  profile: IShopProfile,
  target: PrintTarget = "receipt",
): string {
  const modeLabel: Record<IPaymentRecord["mode"], string> = {
    cash: "Cash",
    upi: "UPI",
    cheque: "Cheque",
    bank_transfer: "Bank transfer",
  };
  const widthCss = target === "receipt" ? profile.receiptWidth : "100%";
  const detailsRows: string[] = [];
  if (payment.reference) {
    detailsRows.push(
      `<tr><td>Reference</td><td class="num">${escapeHtml(payment.reference)}</td></tr>`,
    );
  }
  if (payment.mode === "cheque") {
    detailsRows.push(
      `<tr><td>Cheque</td><td class="num">${escapeHtml(payment.chequeNo ?? "")} (${escapeHtml(payment.chequeBank ?? "")}, ${escapeHtml(payment.chequeDate ?? "")})</td></tr>`,
    );
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(payment.receiptNo)}</title>
<style>
  body { background: #fff; color: #000; font-family: system-ui, sans-serif; font-size: 13px; margin: 12px; width: ${widthCss}; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  .muted { color: #222; font-size: 12px; margin: 0 0 8px; }
  hr { border: 0; border-top: 1px solid #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 3px 0; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .total { font-weight: 700; font-size: 15px; }
</style>
</head>
<body>
  <h1>${escapeHtml(profile.name)}</h1>
  ${profile.address ? `<p class="muted">${escapeHtml(profile.address)}</p>` : ""}
  ${profile.phone ? `<p class="muted">${escapeHtml(profile.phone)}</p>` : ""}
  <hr />
  <table>
    <tr><td><strong>Payment Receipt</strong></td><td class="num"><strong>${escapeHtml(payment.receiptNo)}</strong></td></tr>
    <tr><td>Date</td><td class="num">${escapeHtml(payment.businessDate)}</td></tr>
    <tr><td>Received from</td><td class="num">${escapeHtml(payment.partyName)}</td></tr>
    <tr><td>Mode</td><td class="num">${modeLabel[payment.mode]}</td></tr>
    ${detailsRows.join("")}
    <tr class="total"><td>Amount received</td><td class="num">${escapeHtml(formatRupees(payment.amountPaise))}</td></tr>
  </table>
  ${profile.footer ? `<hr /><p class="muted">${escapeHtml(profile.footer)}</p>` : ""}
</body>
</html>`;
}
