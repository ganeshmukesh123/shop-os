import { buildHandlersFixture } from "../../../../tests/helpers/handlersFixture";

async function setupSignedInOwner() {
  const fixture = buildHandlersFixture();
  const created = await fixture.handlers["session.setupOwner"]({ name: "Owner", pin: "1234" });
  if (!created.ok) throw new Error(created.message);
  await fixture.handlers["session.signIn"]({ userId: created.data.user.id, pin: "1234" });
  return { ...fixture, ownerId: created.data.user.id };
}

describe("CashService (T041, T043)", () => {
  it("opens, records sales/cancels/expenses/drops/in, requires notes and variance reason, alerts owner, and audits every transition", async () => {
    const { handlers, testDb, ownerId } = await setupSignedInOwner();
    try {
      const opened = await handlers["cash.open"]({ openingFloatPaise: 200_000 });
      expect(opened).toMatchObject({ ok: true, data: { session: { status: "open" } } });
      expect(await handlers["cash.open"]({ openingFloatPaise: 0 })).toMatchObject({
        ok: false,
        code: "SESSION_ALREADY_OPEN",
      });

      const item = await handlers["items.create"]({
        name: "Cement 50kg",
        unit: "bag",
        pricePaise: 40_000,
        openingQtyMilli: 100_000,
      });
      if (!item.ok) throw new Error(item.message);

      // Cash sale ₹19,200 (48 bags x ₹400) + another ₹400 cash sale that gets cancelled.
      const mainBill = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.data.item.id,
            quantityMilli: 48_000,
            ratePaise: 40_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(mainBill.ok).toBe(true);

      const cancelledBill = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.data.item.id,
            quantityMilli: 1_000,
            ratePaise: 40_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      if (!cancelledBill.ok) throw new Error(cancelledBill.message);

      // Allow owner direct cancel for this test.
      await handlers["roles.setPermission"]({
        roleCode: "owner",
        permission: "bill.cancel",
        mode: "allow",
      });
      expect(
        await handlers["bills.cancel"]({ id: cancelledBill.data.bill.id, reason: "Wrong qty" }),
      ).toMatchObject({ ok: true });

      // Blank note refused for out/in.
      expect(
        await handlers["cash.out"]({ kind: "expense", amountPaise: 100_000, note: "   " }),
      ).toMatchObject({ ok: false, code: "NOTE_REQUIRED" });
      expect(await handlers["cash.in"]({ amountPaise: 50_000, note: "" })).toMatchObject({
        ok: false,
        code: "NOTE_REQUIRED",
      });

      // Cash out: ₹1,000 expense, ₹3,000 drop; cash in: ₹1,250 other -> expected = 2000 + 19200 - 1000 - 3000 + 1250 = ₹18,450 (1,845,000 paise).
      expect(
        await handlers["cash.out"]({ kind: "expense", amountPaise: 100_000, note: "Tea & snacks" }),
      ).toMatchObject({ ok: true });
      expect(
        await handlers["cash.out"]({ kind: "drop", amountPaise: 300_000, note: "Bank deposit" }),
      ).toMatchObject({ ok: true });
      expect(
        await handlers["cash.in"]({ amountPaise: 125_000, note: "Misc cash in" }),
      ).toMatchObject({ ok: true });

      const current = await handlers["cash.current"]({});
      expect(current).toMatchObject({ ok: true, data: { expectedPaise: 1_845_000 } });

      // Start count & cancel count both audited.
      expect(await handlers["cash.startCount"]({})).toMatchObject({
        ok: true,
        data: { session: { status: "counting" } },
      });
      expect(await handlers["cash.cancelCount"]({})).toMatchObject({
        ok: true,
        data: { session: { status: "open" } },
      });
      expect(await handlers["cash.startCount"]({})).toMatchObject({
        ok: true,
        data: { session: { status: "counting" } },
      });

      // Count ₹18,200 (variance -₹250 = -25000 paise) without reason -> REASON_REQUIRED.
      const denominations = { "50000": 36, "10000": 2 };
      expect(await handlers["cash.close"]({ denominations })).toMatchObject({
        ok: false,
        code: "REASON_REQUIRED",
      });

      // Close with reason -> variance -25000 exceeds ₹200 threshold -> owner exception raised.
      const closed = await handlers["cash.close"]({
        denominations,
        varianceReason: "Short change",
      });
      expect(closed).toMatchObject({
        ok: true,
        data: {
          session: { status: "closed", expectedPaise: 1_845_000, countedPaise: 1_820_000 },
          variancePaise: -25_000,
          alerted: true,
        },
      });

      expect(
        testDb.sqlite
          .prepare(
            "select count(*) from exception_event where kind = 'cash_variance' and status = 'open'",
          )
          .pluck()
          .get(),
      ).toBe(1);

      // Closed session cannot change.
      expect(
        await handlers["cash.out"]({ kind: "expense", amountPaise: 100, note: "After close" }),
      ).toMatchObject({ ok: false, code: "NO_OPEN_SESSION" });

      // Audit rows exist for every cash transition.
      const actions = testDb.sqlite
        .prepare("select action from audit_log where user_id = ? order by seq")
        .pluck()
        .all(ownerId) as string[];
      expect(actions).toEqual(
        expect.arrayContaining([
          "cash.open",
          "cash.expense",
          "cash.drop",
          "cash.in",
          "cash.start_count",
          "cash.cancel_count",
          "cash.close",
        ]),
      );
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);

  it("implicitly opens a zero-float session on cash sale without blocking billing and rolls back on audit failure", async () => {
    const { handlers, testDb } = await setupSignedInOwner();
    try {
      const item = await handlers["items.create"]({
        name: "Brush",
        unit: "pcs",
        pricePaise: 15_000,
        openingQtyMilli: 10_000,
      });
      if (!item.ok) throw new Error(item.message);

      // Cash sale with no open session -> opens zero-float session + raises cash_implicit_open exception.
      const saved = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.data.item.id,
            quantityMilli: 1000,
            ratePaise: 15_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(saved.ok).toBe(true);
      expect(await handlers["cash.current"]({})).toMatchObject({
        ok: true,
        data: { session: { openingFloatPaise: 0, status: "open" }, expectedPaise: 15_000 },
      });
      expect(
        testDb.sqlite
          .prepare(
            "select count(*) from exception_event where kind = 'cash_implicit_open' and status = 'open'",
          )
          .pluck()
          .get(),
      ).toBe(1);

      // Audit failure rolls back cash out and leaves no cash entry or audit row.
      testDb.sqlite.exec(
        "create trigger fail_cash_audit before insert on audit_log begin select raise(abort,'cash rollback'); end",
      );
      const beforeEntries = testDb.sqlite.prepare("select count(*) from cash_entry").pluck().get();
      expect(
        await handlers["cash.out"]({ kind: "expense", amountPaise: 1000, note: "Rollback test" }),
      ).toMatchObject({ ok: false });
      expect(testDb.sqlite.prepare("select count(*) from cash_entry").pluck().get()).toBe(
        beforeEntries,
      );
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);
});
