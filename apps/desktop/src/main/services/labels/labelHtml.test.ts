import { encodeCode128B } from "@shopos/core";
import { barcodeSvg } from "./barcodeSvg";
import { renderLabelsHtml, type ILabelItem } from "./labelHtml";

/**
 * Spec 002 T077 (research D13, OI-6): barcode labels and shelf tags as HTML for printToPDF, on a
 * 65-up A4 sheet (38.1 x 21.2 mm, 5 across, 13 down) or one label per page.
 */
const itemNumbered = (itemNumber: number): ILabelItem => ({
  itemCode: `ITM-${String(itemNumber).padStart(4, "0")}`,
  name: `Elbow ${itemNumber} in`,
  pricePaise: 4_500,
  declaredQtyMilli: null,
  declaredUom: null,
  locationTag: null,
});
const labelsIn = (html: string) => html.match(/class="label /g)?.length ?? 0;
const pagesIn = (html: string) => html.match(/class="page"/g)?.length ?? 0;

describe("barcodeSvg (spec 002 T077)", () => {
  it("draws one bar per bar of the Code 128 pattern, with quiet zones", () => {
    const encoded = encodeCode128B("ITM-0042");
    const barCount = [...encoded.pattern].filter((_width, position) => position % 2 === 0).length;

    const svg = barcodeSvg("ITM-0042");

    expect(svg.match(/<rect /g)).toHaveLength(barCount);
    expect(svg).toContain(`viewBox="0 0 ${encoded.moduleCount + 20} 1"`);
  });
});

describe("renderLabelsHtml (spec 002 T077)", () => {
  it("puts 10 barcode labels on one 65-up sheet, each with its code and price", () => {
    const html = renderLabelsHtml(
      Array.from({ length: 10 }, (_unused, index) => itemNumbered(index + 1)),
      "sheet65",
      "barcode",
    );

    expect([pagesIn(html), labelsIn(html)]).toEqual([1, 10]);
    expect(html).toContain("ITM-0007");
    expect(html).toContain("₹45.00");
    expect(html).toContain("38.1mm");
    expect(html).toContain("21.2mm");
  });

  it("starts a second sheet at the 66th label, and gives one page per label for a label printer", () => {
    const items = Array.from({ length: 66 }, (_unused, index) => itemNumbered(index + 1));

    expect(pagesIn(renderLabelsHtml(items, "sheet65", "barcode"))).toBe(2);
    expect(pagesIn(renderLabelsHtml(items.slice(0, 3), "single", "barcode"))).toBe(3);
  });

  it("prints a shelf tag's price per litre and rack, and escapes names", () => {
    const html = renderLabelsHtml(
      [
        {
          itemCode: "ITM-0101",
          name: "Royale <Pastel> 4 L",
          pricePaise: 145_000,
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          locationTag: "Rack B3",
        },
      ],
      "single",
      "shelf",
    );

    expect(html).toContain("₹362.50 per litre");
    expect(html).toContain("Rack B3");
    expect(html).toContain("Royale &lt;Pastel&gt; 4 L");
  });
});
