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
      newValues: { size: ["2 in"] },
      newItems: [{ axes: { size: "2 in" }, pricePaise: 30_000 }],
    });

    expect(saved.ok && saved.data.variants.map((variant) => variant.sellingPricePaise)).toEqual([
      13_000, 12_000, 30_000,
    ]);
  });

  it("refuses a kind or a unit with INVALID_FIELD, saving nothing", async () => {
    const { handlers, family } = await createPvcPipe();

    const withKind = await handlers["families.saveEdit"]({
      familyId: family.id,
      family: { kind: "base_paint" },
    });
    const withUnit = await handlers["families.saveEdit"]({
      familyId: family.id,
      newItems: [{ axes: { size: "2 in" }, pricePaise: 30_000, baseUom: "metre" }],
    });

    expect(withKind).toMatchObject({ ok: false, code: "INVALID_FIELD" });
    expect(withUnit).toMatchObject({ ok: false, code: "INVALID_FIELD" });
    const reread = await handlers["families.get"]({ id: family.id });
    expect(reread.ok && reread.data.variants).toHaveLength(2);
  });

  it("returns a refusal's row and field to the screen", async () => {
    const { handlers, family } = await createPvcPipe();

    const refused = await handlers["families.saveEdit"]({
      familyId: family.id,
      newItems: [{ axes: { size: "1 in" }, pricePaise: 30_000 }],
    });

    expect(refused).toMatchObject({
      ok: false,
      code: "DUPLICATE_SIGNATURE",
      details: { rowKey: "size=1 in", field: "axes" },
    });
  });

  it("names the path of a new item without a price, so the form marks that row", async () => {
    const { handlers, family } = await createPvcPipe();

    const refused = await handlers["families.saveEdit"]({
      familyId: family.id,
      newItems: [{ axes: { size: "2 in" } }],
    });

    expect(refused).toMatchObject({
      ok: false,
      code: "INVALID_FIELD",
      details: { path: "newItems.0.pricePaise" },
    });
  });
});
