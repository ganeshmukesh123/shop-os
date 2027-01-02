import { formatRupees, type IPartyStatementView, type IShopProfile } from "@shopos/core";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatSignedBalance(paise: number): string {
  if (paise > 0) return `${formatRupees(paise)} Dr`;
  if (paise < 0) return `${formatRupees(Math.abs(paise))} Cr`;
  return formatRupees(0);
}

/** Black-on-white printable A4 party account statement (spec 004 T036, T046). */
export function renderStatementHtml(
  statement: IPartyStatementView,
  profile: IShopProfile,
  phone: string | null,
): string {
  const rowsHtml = statement.entries
    .map(
      (entry) => `
      <tr>
        <td>${escapeHtml(entry.businessDate)}</td>
        <td>${escapeHtml(entry.entryType.replaceAll("_", " "))}</td>
        <td>${escapeHtml(entry.note ?? "")}</td>
        <td class="num">${entry.amountPaise > 0 ? escapeHtml(formatRupees(entry.amountPaise)) : ""}</td>
        <td class="num">${entry.amountPaise < 0 ? escapeHtml(formatRupees(Math.abs(entry.amountPaise))) : ""}</td>
        <td class="num">${escapeHtml(formatSignedBalance(entry.runningBalancePaise))}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Statement - ${escapeHtml(statement.partyName)}</title>
<style>
  body { background: #fff; color: #000; font-family: system-ui, sans-serif; font-size: 12px; margin: 20px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 12px 0 6px; }
  .muted { color: #222; font-size: 11px; margin: 0 0 4px; }
  hr { border: 0; border-top: 1px solid #000; margin: 10px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #ccc; padding: 5px 4px; text-align: left; }
  th { border-bottom: 2px solid #000; font-weight: 700; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .summary-row td { font-weight: 700; border-top: 1px solid #000; border-bottom: 1px solid #000; }
</style>
</head>
<body>
  <h1>${escapeHtml(profile.name)}</h1>
  ${profile.address ? `<div class="muted">${escapeHtml(profile.address)}</div>` : ""}
  ${profile.phone ? `<div class="muted">Phone: ${escapeHtml(profile.phone)}</div>` : ""}
  <hr />
  <h2>Account Statement: ${escapeHtml(statement.partyName)}</h2>
  ${phone ? `<div class="muted">Party Phone: ${escapeHtml(phone)}</div>` : ""}
  <div class="muted">Period: ${escapeHtml(statement.fromDate)} to ${escapeHtml(statement.toDate)}</div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Particulars</th>
        <th>Note</th>
        <th class="num">Debit</th>
        <th class="num">Credit</th>
        <th class="num">Balance</th>
      </tr>
    </thead>
    <tbody>
      <tr class="summary-row">
        <td>${escapeHtml(statement.fromDate)}</td>
        <td colspan="4">Opening balance</td>
        <td class="num">${escapeHtml(formatSignedBalance(statement.openingPaise))}</td>
      </tr>
      ${rowsHtml}
      <tr class="summary-row">
        <td>${escapeHtml(statement.toDate)}</td>
        <td colspan="4">Closing balance</td>
        <td class="num">${escapeHtml(formatSignedBalance(statement.closingPaise))}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
}
