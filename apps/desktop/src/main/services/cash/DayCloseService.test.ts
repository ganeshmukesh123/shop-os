import { buildHandlersFixture } from "../../../../tests/helpers/handlersFixture";

describe("DayCloseService (T042)", () => {
  it("computes scripted day summary matching hand calculation with drill-down ids and adds no audit row on read", async () => {
    const { handlers, testDb } = buildHandlersFixture();
    try {
      const owner = await handlers["session.setupOwner"]({ name: "Owner", pin: "1234" });
      if (!owner.ok) throw new Error(owner.message);
      await handlers["session.signIn"]({ userId: owner.data.user.id, pin: "1234" });
      await handlers["roles.setPermission"]({
        roleCode: "owner",
        permission: "bill.cancel",
        mode: "allow",
      });

      const item = await handlers["items.create"]({
        name: "Acrylic Paint",
        unit: "pcs",
        pricePaise: 50_000,
        openingQtyMilli: 50_000,
      });
      if (!item.ok) throw new Error(item.message);

      await handlers["cash.open"]({ openingFloatPaise: 100_000 });
      const cashBill = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.data.item.id,
            quantityMilli: 2000,
            ratePaise: 50_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      const upiBill = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "upi",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.data.item.id,
            quantityMilli: 1000,
            ratePaise: 50_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      if (!cashBill.ok || !upiBill.ok) throw new Error("Bill save failed");

      // Expected cash = 100_000 float + 100_000 cash sale = 200_000 paise. Count 200_000 -> variance 0.
      await handlers["cash.close"]({ denominations: { "50000": 4 } });

      const auditCountBeforeRead = testDb.sqlite
        .prepare("select count(*) from audit_log")
        .pluck()
        .get();

      const summary = await handlers["dayClose.summary"]({});
      expect(summary.ok).toBe(true);
      if (!summary.ok) return;

      expect(summary.data.salesByMode.cash).toEqual({
        amountPaise: 100_000,
        documentIds: [cashBill.data.bill.id],
      });
      expect(summary.data.salesByMode.upi).toEqual({
        amountPaise: 50_000,
        documentIds: [upiBill.data.bill.id],
      });
      expect(summary.data.cash).toMatchObject({
        expectedPaise: 200_000,
        countedPaise: 200_000,
        variancePaise: 0,
      });
      expect(summary.data.documentIds).toEqual(
        expect.arrayContaining([cashBill.data.bill.id, upiBill.data.bill.id]),
      );

      // Reading the summary writes zero audit entries.
      expect(testDb.sqlite.prepare("select count(*) from audit_log").pluck().get()).toBe(
        auditCountBeforeRead,
      );
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);
});
