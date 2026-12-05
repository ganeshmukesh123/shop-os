import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildHandlersFixture } from "../helpers/handlersFixture";

/** Spec 002 T078: import.* and labels.* through the real handlers, services and SQLite. */
function tempFile(name: string, text: string) {
  const filePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "import-")), name);
  fs.writeFileSync(filePath, text);
  return filePath;
}

describe("import.* commands (spec 002 T078)", () => {
  it("picks a file, previews it, and commits it", async () => {
    const filePath = tempFile(
      "items.csv",
      "Family,Size,Unit,Price\nElbow,1 in,pcs,45\nElbow,2 in,pcs,60",
    );
    const { handlers } = buildHandlersFixture({ pickedImportFile: filePath });

    const picked = await handlers["import.pickFile"]({});
    const preview = await handlers["import.items.preview"]({ filePath });
    if (!preview.ok) throw new Error(preview.message);
    const committed = await handlers["import.items.commit"]({ previewId: preview.data.previewId });

    expect(picked).toEqual({ ok: true, data: { path: filePath } });
    expect(preview.data).toMatchObject({ rowsOk: 2, errors: [] });
    expect(committed).toEqual({ ok: true, data: { familiesCreated: 1, variantsCreated: 2 } });
  });

  it("passes refusals through as codes", async () => {
    const { handlers } = buildHandlersFixture();

    expect(await handlers["import.items.preview"]({ filePath: "items.pdf" })).toMatchObject({
      ok: false,
      code: "UNSUPPORTED_FORMAT",
    });
    expect(await handlers["import.shades.commit"]({ previewId: "gone" })).toMatchObject({
      ok: false,
      code: "PREVIEW_EXPIRED",
    });
  });
});

describe("labels.* commands (spec 002 T078)", () => {
  it("exports a PDF of an item's barcode label, and refuses no items", async () => {
    const { handlers } = buildHandlersFixture();
    const created = await handlers["items.create"]({
      name: "Elbow 1 in",
      unit: "pcs",
      pricePaise: 4_500,
      openingQtyMilli: 0,
    });
    if (!created.ok) throw new Error(created.message);
    const filePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "labels-")), "labels.pdf");

    const exported = await handlers["labels.exportPdf"]({
      variantIds: [created.data.item.id],
      layout: "sheet65",
      kind: "barcode",
      filePath,
    });

    expect(exported).toEqual({ ok: true, data: { filePath } });
    expect(fs.existsSync(filePath)).toBe(true);
    expect(
      await handlers["labels.print"]({ variantIds: [], layout: "single", kind: "shelf" }),
    ).toMatchObject({ ok: false });
  });
});
