import crypto from "node:crypto";
import { lineApprovalFingerprint } from "@shopos/core";
import { buildHandlersFixture } from "../helpers/handlersFixture";

const sha256 = (text: string) => crypto.createHash("sha256").update(text).digest("hex");

async function setupCounterAndOwner() {
  const fixture = buildHandlersFixture();
  const { handlers, testDb } = fixture;
  const owner = await handlers["session.setupOwner"]({ name: "Owner", pin: "1234" });
  if (!owner.ok) throw new Error(owner.message);
  await handlers["session.signIn"]({ userId: owner.data.user.id, pin: "1234" });

  const counter = await handlers["users.save"]({
    name: "Counter",
    role: "counter",
    pin: "2345",
  });
  if (!counter.ok) throw new Error(counter.message);

  const itemA = await handlers["items.create"]({
    name: "Primer A",
    unit: "pcs",
    pricePaise: 12000,
    openingQtyMilli: 10000,
  });
  const itemB = await handlers["items.create"]({
    name: "Primer B",
    unit: "pcs",
    pricePaise: 12000,
    openingQtyMilli: 10000,
  });
  if (!itemA.ok || !itemB.ok) throw new Error("Item create failed");
  testDb.sqlite
    .prepare("update item_variant set purchase_price_paise = 10000 where id in (?, ?)")
    .run(itemA.data.item.id, itemB.data.item.id);

  await handlers["session.switchUser"]({ userId: counter.data.user.id, pin: "2345" });
  return {
    ...fixture,
    ownerId: owner.data.user.id,
    counterId: counter.data.user.id,
    itemA: itemA.data.item,
    itemB: itemB.data.item,
  };
}

describe("Approval wiring on bills, discounts, cancel and stock adjust (T030, T032, T033)", () => {
  it("requires and consumes below-cost approvals, reports missing line only, rejects item swap, and leaves unconsumed on failed save", async () => {
    const { handlers, testDb, ownerId, itemA, itemB } = await setupCounterAndOwner();
    try {
      const lineAFingerprint = lineApprovalFingerprint(
        {
          variantId: itemA.id,
          unitPricePaise: 8000,
          quantityMilli: 1000,
          lineDiscountPaise: 0,
        },
        sha256,
      );
      const lineBFingerprint = lineApprovalFingerprint(
        {
          variantId: itemB.id,
          unitPricePaise: 8000,
          quantityMilli: 1000,
          lineDiscountPaise: 0,
        },
        sha256,
      );

      // Two below-cost lines without approvals -> APPROVAL_REQUIRED.
      const clientBillId = crypto.randomUUID();
      const unapproved = await handlers["bills.save"]({
        clientBillId,
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            draftLineKey: "line-a",
            itemId: itemA.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
          {
            draftLineKey: "line-b",
            itemId: itemB.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(unapproved).toMatchObject({ ok: false, code: "APPROVAL_REQUIRED" });

      // Approve line-a only -> missing line-b only reported in APPROVAL_REQUIRED.
      const reqA = await handlers["approvals.request"]({
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-a",
        subjectFingerprint: lineAFingerprint,
        amountPaise: 8000,
        detail: { item: itemA.name },
      });
      if (!reqA.ok) throw new Error(reqA.message);
      await handlers["approvals.decideAtCounter"]({
        approvalId: reqA.data.approval.id,
        approverUserId: ownerId,
        pin: "1234",
        decision: "approve",
      });

      const missingSecond = await handlers["bills.save"]({
        clientBillId,
        paymentMode: "cash",
        billDiscountPaise: 0,
        approvalIds: [reqA.data.approval.id],
        lines: [
          {
            draftLineKey: "line-a",
            itemId: itemA.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
          {
            draftLineKey: "line-b",
            itemId: itemB.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(missingSecond).toMatchObject({ ok: false, code: "APPROVAL_REQUIRED" });
      if (!missingSecond.ok) {
        const details = missingSecond.details as { required?: Array<{ subjectId: string }> };
        expect(details.required?.map((item) => item.subjectId)).toEqual(["line-b"]);
      }

      // Replacing approved itemA with itemB at the same price in slot line-a -> APPROVAL_INVALID and bill not saved.
      const swapped = await handlers["bills.save"]({
        clientBillId,
        paymentMode: "cash",
        billDiscountPaise: 0,
        approvalIds: [reqA.data.approval.id],
        lines: [
          {
            draftLineKey: "line-a",
            itemId: itemB.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(swapped).toMatchObject({ ok: false, code: "APPROVAL_INVALID" });
      expect(testDb.sqlite.prepare("select count(*) from bill").pluck().get()).toBe(0);

      // Failed bill save (inactive item) leaves approval unconsumed.
      const reqB = await handlers["approvals.request"]({
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-b",
        subjectFingerprint: lineBFingerprint,
        amountPaise: 8000,
        detail: { item: itemB.name },
      });
      if (!reqB.ok) throw new Error(reqB.message);
      await handlers["approvals.decideAtCounter"]({
        approvalId: reqB.data.approval.id,
        approverUserId: ownerId,
        pin: "1234",
        decision: "approve",
      });
      testDb.sqlite.prepare("update item_variant set is_active = 0 where id = ?").run(itemB.id);
      const failedSave = await handlers["bills.save"]({
        clientBillId,
        paymentMode: "cash",
        billDiscountPaise: 0,
        approvalIds: [reqA.data.approval.id, reqB.data.approval.id],
        lines: [
          {
            draftLineKey: "line-a",
            itemId: itemA.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
          {
            draftLineKey: "line-b",
            itemId: itemB.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(failedSave).toMatchObject({ ok: false, code: "ITEM_INACTIVE" });
      expect(await handlers["approvals.get"]({ approvalId: reqA.data.approval.id })).toMatchObject({
        ok: true,
        data: { approval: { status: "approved" } },
      });

      // Re-activate itemB and save with both approvals -> both consumed atomically.
      testDb.sqlite.prepare("update item_variant set is_active = 1 where id = ?").run(itemB.id);
      const saved = await handlers["bills.save"]({
        clientBillId,
        paymentMode: "cash",
        billDiscountPaise: 0,
        approvalIds: [reqA.data.approval.id, reqB.data.approval.id],
        lines: [
          {
            draftLineKey: "line-a",
            itemId: itemA.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
          {
            draftLineKey: "line-b",
            itemId: itemB.id,
            quantityMilli: 1000,
            ratePaise: 8000,
            lineDiscountPaise: 0,
          },
        ],
      });
      expect(saved).toMatchObject({ ok: true });
      expect(await handlers["approvals.get"]({ approvalId: reqA.data.approval.id })).toMatchObject({
        ok: true,
        data: { approval: { status: "consumed" } },
      });
      expect(await handlers["approvals.get"]({ approvalId: reqB.data.approval.id })).toMatchObject({
        ok: true,
        data: { approval: { status: "consumed" } },
      });
    } finally {
      testDb.sqlite.close();
    }
  }, 30000);

  it("enforces role and user discount limits, bill cancel approval with audit, and stock adjust threshold approval", async () => {
    const { handlers, testDb, ownerId, counterId, itemA } = await setupCounterAndOwner();
    try {
      // Counter seeded role limit is 3% (₹3.60 on ₹120). Discount ₹5 (500 paise) needs over_discount approval.
      const billIdClient = crypto.randomUUID();
      const overDiscount = await handlers["bills.save"]({
        clientBillId: billIdClient,
        paymentMode: "cash",
        billDiscountPaise: 500,
        lines: [{ itemId: itemA.id, quantityMilli: 1000, ratePaise: 12000, lineDiscountPaise: 0 }],
      });
      expect(overDiscount).toMatchObject({
        ok: false,
        code: "APPROVAL_REQUIRED",
        details: expect.objectContaining({ kind: "over_discount" }),
      });

      const discountReq = await handlers["approvals.request"]({
        kind: "over_discount",
        subjectType: "draft_bill",
        subjectId: billIdClient,
        amountPaise: 500,
        detail: { billDiscountPaise: 500 },
      });
      if (!discountReq.ok) throw new Error(discountReq.message);
      await handlers["approvals.decideAtCounter"]({
        approvalId: discountReq.data.approval.id,
        approverUserId: ownerId,
        pin: "1234",
        decision: "approve",
      });

      const savedBill = await handlers["bills.save"]({
        clientBillId: billIdClient,
        paymentMode: "cash",
        billDiscountPaise: 500,
        approvalIds: [discountReq.data.approval.id],
        lines: [{ itemId: itemA.id, quantityMilli: 1000, ratePaise: 12000, lineDiscountPaise: 0 }],
      });
      expect(savedBill).toMatchObject({ ok: true });
      if (!savedBill.ok) return;

      // Cancel requires approval, consumes it, and writes bill.cancel to audit_log.
      expect(
        await handlers["bills.cancel"]({ id: savedBill.data.bill.id, reason: "Customer returned" }),
      ).toMatchObject({ ok: false, code: "APPROVAL_REQUIRED" });

      const cancelReq = await handlers["approvals.request"]({
        kind: "cancel",
        subjectType: "bill",
        subjectId: savedBill.data.bill.id,
        detail: { billNo: savedBill.data.bill.number },
      });
      if (!cancelReq.ok) throw new Error(cancelReq.message);
      await handlers["approvals.decideAtCounter"]({
        approvalId: cancelReq.data.approval.id,
        approverUserId: ownerId,
        pin: "1234",
        decision: "approve",
      });

      const cancelled = await handlers["bills.cancel"]({
        id: savedBill.data.bill.id,
        reason: "Customer returned",
        approvalId: cancelReq.data.approval.id,
      });
      expect(cancelled).toMatchObject({ ok: true, data: { bill: { status: "cancelled" } } });
      expect(
        testDb.sqlite
          .prepare("select count(*) from audit_log where action = 'bill.cancel' and user_id = ?")
          .pluck()
          .get(counterId),
      ).toBe(1);

      // Stock adjust over threshold requires approval for Manager, consumes it atomically.
      await handlers["session.switchUser"]({ userId: ownerId, pin: "1234" });
      const manager = await handlers["users.save"]({
        name: "Manager",
        role: "manager",
        pin: "5678",
      });
      if (!manager.ok) throw new Error(manager.message);
      await handlers["roles.setPermission"]({
        roleCode: "manager",
        permission: "stock.adjust",
        mode: "allow",
        thresholdPaise: 5000,
      });
      await handlers["session.switchUser"]({ userId: manager.data.user.id, pin: "5678" });

      // Adjust 2 pcs (₹200 > ₹50 threshold) -> APPROVAL_REQUIRED.
      expect(
        await handlers["stock.adjust"]({
          itemId: itemA.id,
          mode: "add",
          quantityMilli: -2000,
          note: "Damaged tins",
        }),
      ).toMatchObject({ ok: false, code: "APPROVAL_REQUIRED" });

      const stockReq = await handlers["approvals.request"]({
        kind: "stock_adjust_over_threshold",
        subjectType: "item",
        subjectId: itemA.id,
        amountPaise: 20000,
        detail: { item: itemA.name },
      });
      if (!stockReq.ok) throw new Error(stockReq.message);
      await handlers["approvals.decideAtCounter"]({
        approvalId: stockReq.data.approval.id,
        approverUserId: ownerId,
        pin: "1234",
        decision: "approve",
      });

      const adjusted = await handlers["stock.adjust"]({
        itemId: itemA.id,
        mode: "add",
        quantityMilli: -2000,
        note: "Damaged tins",
        approvalId: stockReq.data.approval.id,
      });
      expect(adjusted).toMatchObject({ ok: true });
      expect(
        await handlers["approvals.get"]({ approvalId: stockReq.data.approval.id }),
      ).toMatchObject({ ok: true, data: { approval: { status: "consumed" } } });
    } finally {
      testDb.sqlite.close();
    }
  }, 30000);
});
