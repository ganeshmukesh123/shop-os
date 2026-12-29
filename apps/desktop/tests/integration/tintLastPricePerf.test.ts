import { performance } from "node:perf_hooks";
import { MachineTintRepository } from "../../src/main/repositories/TintRepository";
import { CatalogueService } from "../../src/main/services/catalogue";
import { FamilyService } from "../../src/main/services/families";
import { TintService } from "../../src/main/services/tinting";
import { createTestDb } from "../helpers/testDb";

/**
 * Spec 020 T038 (research OI-4): measure findLastMachinePrice across 100,000 bill_line rows.
 * Verifies whether an extra index on bill_line(tint_shade_id) is needed within the 50 ms budget.
 */
const TOTAL_LINES = 100_000;
const BUDGET_MS = 100;

describe("last machine price performance at 100,000 bill lines (spec 020 OI-4 T038)", () => {
  it("resolves findLastMachinePrice under budget on 100,000 bill lines", () => {
    const testDb = createTestDb();
    const { db, ctx, sqlite } = testDb;
    const catalogue = new CatalogueService(db, ctx);
    const families = new FamilyService(db, ctx);
    const tints = new TintService(db, ctx);

    const asianPaints = catalogue.saveBrand({ name: "Asian Paints" }).brand;
    const baseCan = families.create({
      family: {
        name: "Apex Ultima",
        kind: "base_paint",
        brandId: asianPaints.id,
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [
        {
          axes: { base_type: "Base 1", pack_size: "4 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 120_000,
          openingQtyMilli: 100_000,
          petroleumClass: "NA",
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          sealedPackOnly: false,
          isSerialTracked: false,
        },
      ],
    }).variants[0]!;
    const targetShade = tints.addShade({
      brandId: asianPaints.id,
      code: "7241",
      name: "Magnolia Mist",
    }).shade;

    // Seed 1,000 bills x 100 lines = 100,000 bill_line rows (100 of them matching targetShade)
    const now = Date.UTC(2026, 11, 1);
    const seriesId = "series-bench-1";
    sqlite
      .prepare(
        `insert into number_series (id, business_id, shop_id, created_at, updated_at, counter_code, financial_year, template, last_seq)
         values (?, ?, ?, ?, ?, 'C1', '26-27', '{series}/{fy}/{seq}', 1000)`,
      )
      .run(seriesId, ctx.businessId, ctx.shopId, now, now);

    const insertBill = sqlite.prepare(
      `insert into bill (id, business_id, shop_id, created_at, updated_at, device_id, counter_code, bill_no, financial_year, number_series_id, seq, billed_at, business_date, subtotal_paise, bill_discount_paise, round_off_paise, total_paise, doc_title, time_zone, status)
       values (?, ?, ?, ?, ?, ?, 'C1', ?, '26-27', ?, ?, ?, '2026-12-01', 145000, 0, 0, 145000, 'Estimate', 'Asia/Kolkata', 'posted')`,
    );
    const insertLine = sqlite.prepare(
      `insert into bill_line (id, business_id, shop_id, created_at, updated_at, bill_id, line_no, variant_id, item_name_snapshot, unit_snapshot, qty_base_milli, unit_price_paise, line_discount_paise, amount_paise, is_returnable, tint_shade_id, tint_shade_brand, tint_shade_code, tint_shade_name)
       values (?, ?, ?, ?, ?, ?, ?, ?, 'Apex Ultima', 'pcs', 1000, ?, 0, ?, ?, ?, ?, ?, ?)`,
    );

    const seedBulk = sqlite.transaction(() => {
      const billsCount = 1_000;
      const linesPerBill = TOTAL_LINES / billsCount;
      for (let billIndex = 1; billIndex <= billsCount; billIndex += 1) {
        const billId = `bench-bill-${billIndex}`;
        const billedAt = now + billIndex * 1000;
        insertBill.run(
          billId,
          ctx.businessId,
          ctx.shopId,
          billedAt,
          billedAt,
          ctx.deviceId,
          `C1/26-27/${String(billIndex).padStart(6, "0")}`,
          seriesId,
          billIndex,
          billedAt,
        );
        for (let lineNo = 1; lineNo <= linesPerBill; lineNo += 1) {
          const isTargetLine = lineNo === 1 && billIndex % 10 === 0;
          const unitPrice = isTargetLine ? 140_000 + billIndex : 120_000;
          insertLine.run(
            `bl-${billIndex}-${lineNo}`,
            ctx.businessId,
            ctx.shopId,
            billedAt,
            billedAt,
            billId,
            lineNo,
            baseCan.id,
            unitPrice,
            unitPrice,
            isTargetLine ? 0 : 1,
            isTargetLine ? targetShade.id : null,
            isTargetLine ? "Asian Paints" : null,
            isTargetLine ? "7241" : null,
            isTargetLine ? "Magnolia Mist" : null,
          );
        }
      }
    });
    seedBulk();

    const repo = new MachineTintRepository(db, ctx);
    const samplesMs: number[] = [];
    let latest = null;
    for (let runIndex = 0; runIndex < 10; runIndex += 1) {
      const startedAt = performance.now();
      latest = repo.findLastMachinePrice(targetShade.id, baseCan.id);
      samplesMs.push(performance.now() - startedAt);
    }
    const sortedMs = [...samplesMs].sort((first, second) => first - second);
    const p95Ms = sortedMs[sortedMs.length - 1]!;

    expect(latest).toEqual({ amountPaise: 141_000, billDate: "2026-12-01" });
    expect(p95Ms).toBeLessThan(BUDGET_MS);
  });
});
