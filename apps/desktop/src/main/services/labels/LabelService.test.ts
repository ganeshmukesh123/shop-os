import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CoreError } from "@shopos/core";
import { createTestDb } from "../../../../tests/helpers/testDb";
import { InventoryService } from "../InventoryService";
import type { IHtmlRenderer } from "../PrintService";
import { LabelService } from "./LabelService";

/** Spec 002 T077: labels for chosen items, exported as a PDF or printed. */
function labelShop(renderer: Partial<IHtmlRenderer> = {}) {
  const testDb = createTestDb();
  const inventory = new InventoryService(testDb.db, testDb.ctx);
  const items = ["Elbow 1 in", "Tee 1 in"].map(
    (name) =>
      inventory.createItem({ name, unit: "pcs", pricePaise: 4_500, openingQtyMilli: 0 }).item,
  );
  const rendered: { html: string; paper: string }[] = [];
  const fullRenderer: IHtmlRenderer = {
    toPdf: async (html, paper) => {
      rendered.push({ html, paper });
      return Buffer.from("%PDF-labels");
    },
    print: async () => ({ success: true }),
    ...renderer,
  };
  return { labels: new LabelService(testDb.db, testDb.ctx, fullRenderer), items, rendered };
}

const codeOf = async (action: () => Promise<unknown>) =>
  action().then(
    () => undefined,
    (caughtError: unknown) => (caughtError instanceof CoreError ? caughtError.code : "OTHER"),
  );

describe("LabelService (spec 002 T077)", () => {
  it("exports the chosen items' barcode labels on an A4 sheet to the PDF path", async () => {
    const { labels, items, rendered } = labelShop();
    const filePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "labels-")), "labels.pdf");

    const result = await labels.exportPdf({
      variantIds: items.map((item) => item.id),
      layout: "sheet65",
      kind: "barcode",
      filePath,
    });

    expect(result).toEqual({ filePath });
    expect(fs.readFileSync(filePath, "utf8")).toBe("%PDF-labels");
    expect(rendered[0]!.paper).toBe("A4");
    expect(rendered[0]!.html).toContain("Elbow 1 in");
    expect(rendered[0]!.html.match(/class="label /g)).toHaveLength(2);
  });

  it("refuses NO_ITEMS for none, WRITE_FAILED when the file cannot be written, PRINT_FAILED", async () => {
    const { labels, items } = labelShop({
      print: async () => ({ success: false, reason: "No printer" }),
    });
    const ids = items.map((item) => item.id);

    expect(
      await codeOf(() =>
        labels.exportPdf({
          variantIds: ["no-such-item"],
          layout: "single",
          kind: "shelf",
          filePath: "x.pdf",
        }),
      ),
    ).toBe("NO_ITEMS");
    expect(
      await codeOf(() =>
        labels.exportPdf({
          variantIds: ids,
          layout: "single",
          kind: "shelf",
          filePath: "/no/such/folder/x.pdf",
        }),
      ),
    ).toBe("WRITE_FAILED");
    expect(
      await codeOf(() => labels.print({ variantIds: ids, layout: "sheet65", kind: "barcode" })),
    ).toBe("PRINT_FAILED");
  });

  it("prints and says how many labels went to the printer", async () => {
    const { labels, items } = labelShop();

    expect(
      await labels.print({
        variantIds: items.map((item) => item.id),
        layout: "single",
        kind: "barcode",
      }),
    ).toEqual({ printed: 2 });
  });
});
