import { buildHandlersFixture } from "../helpers/handlersFixture";

/** Spec 021 T043: families.saveEdit through IPC, and what its input refuses (research D5). */
const pipe = (size: string) => ({
  axes: { size },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 12_000,
  openingQtyMilli: 5_000,
});

async function createPvcPipe() {
  const fixture = buildHandlersFixture();
  const created = await fixture.handlers["families.create"]({
    family: { name: "PVC Pipe", kind: "general", spec: {}, axisKeys: ["size"] },
    variants: [pipe("0.5 in"), pipe("1 in")],
  });
  if (!created.ok) throw new Error(created.message);
  return { handlers: fixture.handlers, ...created.data };
}

describe("families.saveEdit through IPC (spec 021 US4)", () => {
  it("saves a price and a new size and returns the family with all its items", async () => {
    const { handlers, family, variants } = await createPvcPipe();
    const saved = await handlers["families.saveEdit"]({
      familyId: family.id,
      itemChanges: [{ variantId: variants[0]!.id, pricePaise: 13_000 }],
      newItems: [{ axes: { size: "2 in" }, pricePaise: 30_000 }],
    });
    expect(saved.ok && saved.data.variants.map((variant) => variant.sellingPricePaise)).toEqual([
      13_000, 12_000, 30_000,
    ]);
  });

  it("refuses kind, unit, duplicate signatures, and missing prices with row/path details", async () => {
    const { handlers, family } = await createPvcPipe();
    const save = (patch: Record<string, unknown>) =>
      handlers["families.saveEdit"]({ familyId: family.id, ...patch });
    expect(await save({ family: { kind: "base_paint" } })).toMatchObject({
      ok: false,
      code: "INVALID_FIELD",
    });
    expect(
      await save({ newItems: [{ axes: { size: "2 in" }, pricePaise: 30_000, baseUom: "metre" }] }),
    ).toMatchObject({ ok: false, code: "INVALID_FIELD" });
    expect(
      await save({ newItems: [{ axes: { size: "1 in" }, pricePaise: 30_000 }] }),
    ).toMatchObject({
      ok: false,
      code: "DUPLICATE_SIGNATURE",
      details: { rowKey: "size=1 in", field: "axes" },
    });
    expect(await save({ newItems: [{ axes: { size: "2 in" } }] })).toMatchObject({
      ok: false,
      code: "INVALID_FIELD",
      details: { path: "newItems.0.pricePaise" },
    });
    const reread = await handlers["families.get"]({ id: family.id });
    expect(reread.ok && reread.data.variants).toHaveLength(2);
  });
});
