import { formatRupees, shelfTagOf } from "@shopos/core";
import { barcodeSvg } from "./barcodeSvg";

/** What a label shows of an item. */
export interface ILabelItem {
  itemCode: string;
  name: string;
  pricePaise: number;
  declaredQtyMilli: number | null;
  declaredUom: string | null;
  locationTag: string | null;
}

export type LabelLayout = "sheet65" | "single";
export type LabelKind = "barcode" | "shelf";

/**
 * The 65-up A4 sheet (OI-6 open: the shop's own stock may differ): 5 across, 13 down, 38.1 x
 * 21.2 mm, 2.5 mm between columns, centred on the page.
 */
const SHEET = {
  perPage: 65,
  columns: 5,
  widthMm: 38.1,
  heightMm: 21.2,
  columnGapMm: 2.5,
  topMm: 10.7,
  sideMm: 4.75,
};

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function barcodeLabel(item: ILabelItem): string {
  return `<div class="label barcode-label"><div class="name">${esc(item.name)}</div>${barcodeSvg(item.itemCode)}<div class="code">${esc(item.itemCode)}</div><div class="price">${formatRupees(item.pricePaise)}</div></div>`;
}

function shelfLabel(item: ILabelItem): string {
  const tag = shelfTagOf({ ...item, name: item.name });
  const unitPrice = tag.unitPrice ? `<div class="unit">${esc(tag.unitPrice)}</div>` : "";
  const location = tag.location ? `<div class="rack">${esc(tag.location)}</div>` : "";
  return `<div class="label shelf-label"><div class="name">${esc(tag.name)}</div><div class="price big">${tag.price}</div>${unitPrice}${location}</div>`;
}

const STYLE = `
@page { margin: 0; }
body { margin: 0; font-family: sans-serif; color: #000; background: #fff; }
.page { break-after: page; }
.page:last-child { break-after: auto; }
.sheet { padding: ${SHEET.topMm}mm ${SHEET.sideMm}mm 0; display: grid; grid-template-columns: repeat(${SHEET.columns}, ${SHEET.widthMm}mm); column-gap: ${SHEET.columnGapMm}mm; grid-auto-rows: ${SHEET.heightMm}mm; }
.label { width: ${SHEET.widthMm}mm; height: ${SHEET.heightMm}mm; box-sizing: border-box; padding: 1mm; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 6pt; }
.barcode { width: 100%; height: 8mm; }
.code { font-family: monospace; }
.big { font-size: 11pt; font-weight: bold; }
.name { font-weight: bold; text-align: center; }`;

/**
 * Labels as HTML for printToPDF (spec 002 T077): barcode labels (name, Code 128 of the item code,
 * the code, the price) or shelf tags (name, price, price per litre or kg, rack), on 65-up sheets or
 * one per page for a label printer. Always black on white.
 */
export function renderLabelsHtml(
  items: readonly ILabelItem[],
  layout: LabelLayout,
  kind: LabelKind,
): string {
  const labels = items.map(kind === "barcode" ? barcodeLabel : shelfLabel);
  const pageSize = layout === "sheet65" ? SHEET.perPage : 1;
  const pages = Array.from({ length: Math.ceil(labels.length / pageSize) }, (_unused, pageIndex) =>
    labels.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).join(""),
  );
  const pageClass = layout === "sheet65" ? "sheet" : "single";
  const body = pages
    .map(
      (labelsOfPage) => `<div class="page"><div class="${pageClass}">${labelsOfPage}</div></div>`,
    )
    .join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Labels</title><style>${STYLE}</style></head><body>${body}</body></html>`;
}
