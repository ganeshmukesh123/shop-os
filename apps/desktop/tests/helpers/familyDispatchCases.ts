import type {
  IFamilyCommandMap,
  IImportLabelCommandMap,
  IMergeCommandMap,
  ITintCommandMap,
} from "@shopos/core";

/**
 * One dispatch case per spec 002 US1 command for ipcRegistration.test.ts: an input and the part of
 * the result that proves the command reached its own handler on an empty shop.
 */
const invalid = { ok: false, code: "INVALID_FIELD" };
const notFound = { ok: false, code: "NOT_FOUND" };

export const FAMILY_DISPATCH_CASES = {
  "catalogue.categories.list": { input: {}, expected: { ok: true, data: { categories: [] } } },
  "catalogue.categories.save": { input: { name: "" }, expected: invalid },
  "catalogue.brands.list": { input: {}, expected: { ok: true, data: { brands: [] } } },
  "catalogue.brands.save": { input: { name: "" }, expected: invalid },
  "catalogue.units.list": { input: {}, expected: { ok: true } },
  "families.previewVariants": {
    input: { axisKeys: ["size"], axisValues: { size: ["1 in"] } },
    expected: {
      ok: true,
      data: {
        combinations: [{ axes: { size: "1 in" }, axisSignature: "size=1 in", displayName: "1 in" }],
      },
    },
  },
  "families.create": { input: { family: { name: "" }, variants: [] }, expected: invalid },
  "families.get": { input: { id: "no-such-family" }, expected: notFound },
  "families.update": { input: { id: "no-such-family", name: "Pipe" }, expected: notFound },
  "families.addVariants": { input: { familyId: "x", variants: [] }, expected: invalid },
  "variants.update": { input: { id: "no-such-variant" }, expected: notFound },
  "variants.setActive": { input: { id: "no-such-variant", isActive: false }, expected: notFound },
  "items.search": {
    input: { query: "pipe", limit: 5 },
    expected: { ok: true, data: { results: [] } },
  },
  "families.grid": { input: { familyId: "no-such-family" }, expected: notFound },
  "families.saveEdit": { input: { familyId: "no-such-family" }, expected: notFound },
  "variants.setConversions": {
    input: { variantId: "no-such-variant", conversions: [] },
    expected: notFound,
  },
} satisfies Record<keyof IFamilyCommandMap, { input: unknown; expected: object }>;

/** The same for the US2 lookup, duplicate and merge commands. */
export const MERGE_DISPATCH_CASES = {
  "items.lookupBarcode": {
    input: { code: "0000" },
    expected: { ok: true, data: { variants: [] } },
  },
  "items.checkDuplicates": {
    input: { draft: { name: "Gate valve", axisSignature: "" } },
    expected: { ok: true, data: { candidates: [] } },
  },
  "items.merge": { input: { survivorId: "a", mergedId: "b", reason: "x" }, expected: notFound },
  "items.merge.list": {
    input: { limit: 10, offset: 0 },
    expected: { ok: true, data: { merges: [], total: 0 } },
  },
  "exceptions.list": { input: {}, expected: { ok: true, data: { events: [] } } },
  "exceptions.resolve": { input: { id: "no-such-issue", note: "x" }, expected: notFound },
  "variants.setBarcodes": {
    input: { variantId: "no-such-item", barcodes: [] },
    expected: notFound,
  },
  "items.history": { input: { variantId: "no-such-item" }, expected: notFound },
  "variants.setSearchNames": {
    input: { variantIds: ["no-such-item"], names: [] },
    expected: notFound,
  },
  "items.merge.reverse": {
    input: { mergeLogId: "no-such-merge", reason: "x" },
    expected: notFound,
  },
} satisfies Record<keyof IMergeCommandMap, { input: unknown; expected: object }>;

/** The same for the US3 tint commands. */
export const TINT_DISPATCH_CASES = {
  "tint.shades.search": { input: { query: "sky" }, expected: { ok: true, data: { shades: [] } } },
  "tint.shades.add": { input: { brandId: "no-brand", code: "7241" }, expected: notFound },
  "tint.machine.lastPrice": {
    input: { shadeId: "no-shade", baseVariantId: "no-base" },
    expected: notFound,
  },
  "tint.resolve": {
    input: { productFamilyId: "no-family", shadeId: "no-shade", packVariantId: "no-pack" },
    expected: notFound,
  },
  "tint.customShade.save": {
    input: {
      shadeName: "Mint",
      baseVariantId: "x",
      lines: [{ colorantVariantId: "y", qtyMilli: 1 }],
    },
    expected: { ok: false, code: "LABEL_REQUIRED" },
  },
  "tint.formula.saveVersion": {
    input: {
      shadeId: "no-shade",
      baseVariantId: "x",
      lines: [{ colorantVariantId: "y", qtyMilli: 1 }],
    },
    expected: notFound,
  },
  "tint.repeat.list": { input: {}, expected: { ok: true, data: { shades: [] } } },
  "tint.formulas.list": { input: { shadeId: "no-such-shade" }, expected: notFound },
  "tint.charges.list": { input: {}, expected: { ok: true, data: { rules: [] } } },
  "tint.charges.save": { input: { rules: [] }, expected: { ok: true, data: { rules: [] } } },
} satisfies Record<keyof ITintCommandMap, { input: unknown; expected: object }>;

/** The same for the US4 import and label commands. */
export const IMPORT_LABEL_DISPATCH_CASES = {
  "import.pickFile": { input: {}, expected: { ok: true, data: { path: null } } },
  "import.preview.rows": {
    input: { previewId: "gone", offset: 0, limit: 50 },
    expected: { ok: false, code: "PREVIEW_EXPIRED" },
  },
  "import.items.preview": {
    input: { filePath: "items.pdf" },
    expected: { ok: false, code: "UNSUPPORTED_FORMAT" },
  },
  "import.items.commit": {
    input: { previewId: "gone" },
    expected: { ok: false, code: "PREVIEW_EXPIRED" },
  },
  "import.shades.preview": {
    input: { filePath: "shades.pdf" },
    expected: { ok: false, code: "UNSUPPORTED_FORMAT" },
  },
  "import.shades.commit": {
    input: { previewId: "gone" },
    expected: { ok: false, code: "PREVIEW_EXPIRED" },
  },
  "labels.exportPdf": {
    input: { variantIds: [], layout: "sheet65", kind: "barcode", filePath: "x.pdf" },
    expected: { ok: false, code: "NO_ITEMS" },
  },
  "labels.print": {
    input: { variantIds: [], layout: "single", kind: "shelf" },
    expected: { ok: false, code: "NO_ITEMS" },
  },
} satisfies Record<keyof IImportLabelCommandMap, { input: unknown; expected: object }>;
