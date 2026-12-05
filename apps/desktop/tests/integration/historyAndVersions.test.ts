import { buildHandlersFixture } from "../helpers/handlersFixture";

/**
 * Spec 002 T094 (OD-7): items.history (bills, adjustments and merges, newest first, including
 * variants merged into the item) and tint.formulas.list (every version per can, newest first).
 */
let billNumber = 0;

async function shop() {
  const fixture = buildHandlersFixture();
  const { handlers } = fixture;
  const create = async (name: string, openingQtyMilli: number) => {
    const created = await handlers["items.create"]({
      name,
      unit: "pcs",
      pricePaise: 12_000,
      openingQtyMilli,
    });
    if (!created.ok) throw new Error(created.message);
    return created.data.item;
  };
  const sell = async (itemId: string, quantityMilli: number) => {
    billNumber += 1;
    const saved = await handlers["bills.save"]({
      clientBillId: `0193b5a2-7c1e-7d3a-8f00-${String(900 + billNumber).padStart(12, "0")}`,
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [{ itemId, quantityMilli, ratePaise: 12_000, lineDiscountPaise: 0 }],
    });
    if (!saved.ok) throw new Error(saved.message);
    return saved.data.bill;
  };
  return { ...fixture, create, sell };
}

describe("items.history (spec 002 T094)", () => {
  it("lists opening stock, a sale, an adjustment and a cancel, newest first", async () => {
    const { handlers, create, sell } = await shop();
    const pipe = await create("PVC Pipe 1 inch", 10_000);
    const bill = await sell(pipe.id, 2_000);
    await handlers["stock.adjust"]({
      itemId: pipe.id,
      mode: "add",
      quantityMilli: 5_000,
      note: "Delivery",
    });
    await handlers["bills.cancel"]({ id: bill.id, reason: "Wrong item" });

    const history = await handlers["items.history"]({ variantId: pipe.id });

    if (!history.ok) throw new Error(history.message);
    expect(history.data.events.map(({ kind, qtyMilli }) => [kind, qtyMilli])).toEqual([
      ["bill_cancel", 2_000],
      ["adjustment", 5_000],
      ["bill", -2_000],
      ["opening", 10_000],
    ]);
    expect(history.data.events.find((event) => event.kind === "bill")).toMatchObject({
      billNo: bill.number,
    });
    expect(history.data.events.find((event) => event.kind === "adjustment")).toMatchObject({
      note: "Delivery",
    });
  });

  it("includes a merged item's own bills, and the merge itself, on the survivor", async () => {
    const { handlers, create, sell } = await shop();
    const survivor = await create("PVC Pipe 1 inch", 10_000);
    const merged = await create("Pipe PVC one inch", 4_000);
    await sell(merged.id, 1_000);
    await handlers["items.merge"]({
      survivorId: survivor.id,
      mergedId: merged.id,
      reason: "Entered twice",
    });

    const history = await handlers["items.history"]({ variantId: survivor.id });

    if (!history.ok) throw new Error(history.message);
    const kinds = history.data.events.map(({ kind, variantId }) => [
      kind,
      variantId === merged.id ? "B" : "A",
    ]);
    expect(kinds).toEqual(
      expect.arrayContaining([
        ["merge", "A"],
        ["merge", "B"],
        ["bill", "B"],
        ["opening", "B"],
        ["opening", "A"],
      ]),
    );
  });

  it("refuses an item that is not here", async () => {
    const { handlers } = await shop();

    expect(await handlers["items.history"]({ variantId: "no-such-item" })).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
  });
});

describe("tint.formulas.list (spec 002 T094)", () => {
  it("lists every version of the shade per can, newest first, with colorant names", async () => {
    const { handlers } = await shop();
    const paint = {
      petroleumClass: "B" as const,
      tradeLabel: null,
      warrantyMonths: null,
      isSerialTracked: false,
    };
    const royale = await handlers["families.create"]({
      family: {
        name: "Royale",
        kind: "base_paint",
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [
        {
          ...paint,
          axes: { base_type: "Pastel", pack_size: "4 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 145_000,
          openingQtyMilli: 0,
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          sealedPackOnly: true,
        },
      ],
    });
    const blue = await handlers["families.create"]({
      family: { name: "Blue", kind: "colorant", spec: {}, axisKeys: [] },
      variants: [
        {
          ...paint,
          axes: {},
          baseUom: "ml",
          allowDecimal: true,
          sellingPricePaise: 300,
          openingQtyMilli: 0,
          declaredQtyMilli: 1_000_000,
          declaredUom: "ml",
          sealedPackOnly: false,
        },
      ],
    });
    if (!royale.ok || !blue.ok) throw new Error("setup");
    const base = royale.data.variants[0]!.id;
    const colorant = blue.data.variants[0]!.id;
    const saved = await handlers["tint.customShade.save"]({
      shadeName: "Sky Blue",
      customerLabel: "Sharma",
      baseVariantId: base,
      lines: [{ colorantVariantId: colorant, qtyMilli: 12_500 }],
    });
    if (!saved.ok) throw new Error(saved.message);
    await handlers["tint.formula.saveVersion"]({
      shadeId: saved.data.shade.id,
      baseVariantId: base,
      lines: [{ colorantVariantId: colorant, qtyMilli: 13_000 }],
    });

    const listed = await handlers["tint.formulas.list"]({ shadeId: saved.data.shade.id });

    if (!listed.ok) throw new Error(listed.message);
    expect(
      listed.data.formulas.map(({ version, baseName, lines }) => [
        version,
        baseName,
        lines[0]!.name,
        lines[0]!.qtyMilli,
      ]),
    ).toEqual([
      [2, "Royale Pastel 4 L", "Blue", 13_000],
      [1, "Royale Pastel 4 L", "Blue", 12_500],
    ]);
    expect(await handlers["tint.formulas.list"]({ shadeId: "no-such-shade" })).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
  });
});
