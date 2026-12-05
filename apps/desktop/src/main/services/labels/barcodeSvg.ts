import { encodeCode128B } from "@shopos/core";

/** Code 128 needs 10 modules of white each side for a scanner to find the code. */
const QUIET_ZONE_MODULES = 10;

/**
 * A Code 128 barcode as SVG, one module per unit across, stretched to the box it is placed in
 * (spec 002 T077, research D13). Bars are black on white: labels always print light.
 */
export function barcodeSvg(code: string): string {
  const encoded = encodeCode128B(code);
  const widths = [...encoded.pattern].map(Number);
  const bars = widths.flatMap((width, position) => {
    const start =
      QUIET_ZONE_MODULES + widths.slice(0, position).reduce((total, each) => total + each, 0);
    return position % 2 === 0 ? [`<rect x="${start}" y="0" width="${width}" height="1"/>`] : [];
  });
  const viewWidth = encoded.moduleCount + QUIET_ZONE_MODULES * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewWidth} 1" preserveAspectRatio="none" class="barcode">${bars.join("")}</svg>`;
}
