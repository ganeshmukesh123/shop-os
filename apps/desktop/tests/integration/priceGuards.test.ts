import { randomUUID } from "node:crypto";
import { CoreError } from "@shopos/core";
import { newId, nowMs } from "../../src/main/db/ids";
import { itemBatch } from "../../src/main/db/variantDetailSchema";
import { SessionRepository } from "../../src/main/repositories/SessionRepository";
import { ApprovalService } from "../../src/main/services/approvals/ApprovalService";
import { AuditService } from "../../src/main/services/audit/AuditService";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { OwnerAccess } from "../../src/main/services/users/OwnerAccess";
import { UserService } from "../../src/main/services/users/UserService";
import { SessionManager } from "../../src/main/session/SessionManager";
import { encodeTestPin, verifyTestPin } from "../../src/main/session/testPins";
import { createTestDb } from "../helpers/testDb";

describe("price guards: MRP cap and below-cost approvals (003 T032-T033)", () => {
  it("enforces ABOVE_MRP hard block, below-cost APPROVAL_REQUIRED, valid consume, reuse/expiry/mismatch APPROVAL_INVALID", async () => {
    const testDb = createTestDb();
    try {
      let currentMs = 1_750_000_000_000;
      const clock = () => currentMs;

      const audit = new AuditService(testDb.db, testDb.ctx);
      const usersRepo = new SessionRepository(testDb.db, testDb.ctx);
      const session = new SessionManager(usersRepo, clock, verifyTestPin, audit);
      const ownerAccess = new OwnerAccess(testDb.db, testDb.ctx, session, {
        audit,
        encodePin: encodeTestPin,
      });
      const userAdmin = new UserService(testDb.db, testDb.ctx, session, {
        audit,
        encodePin: encodeTestPin,
      });
      const approvals = new ApprovalService(testDb.db, testDb.ctx, session, {
        audit,
        verifyPin: verifyTestPin,
        now: clock,
      });

      const ownerSetup = await ownerAccess.setupOwner({ name: "Owner", pin: "1256" });
      const ownerId = ownerSetup.user.id;
      await session.signIn(ownerId, "1256");
      const counter = await userAdmin.create({
        name: "Counter Staff",
        role: "counter",
        pin: "2345",
      });
      const counterId = counter.id;
      await session.signIn(counterId, "2345");

      const actor = { userId: counterId, approvals, audit };
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const paint = inventory.createItem({
        name: "Paint 1 L",
        unit: "pcs",
        pricePaise: 40_000,
        openingQtyMilli: 20_000,
      }).item;

      // Batch with MRP ₹450 (45000 paise) and landed cost ₹300 (30000 paise)
      const batchId = newId();
      testDb.db
        .insert(itemBatch)
        .values({
          id: batchId,
          businessId: testDb.ctx.businessId,
          shopId: testDb.ctx.shopId,
          createdAt: nowMs(),
          updatedAt: nowMs(),
          variantId: paint.id,
          batchCode: "P-01",
          mrpPaise: 45_000,
          mrpPackQtyMilli: 1000,
          landedCostPaise: 30_000,
          receivedAt: currentMs - 5000,
        })
        .run();

      const billing = new BillingService(testDb.db, testDb.ctx);

      // 1. Above MRP (₹460 > ₹450) -> ABOVE_MRP and writes nothing
      let mrpError: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                draftLineKey: "line-mrp",
                itemId: paint.id,
                quantityMilli: 1000,
                ratePaise: 46_000,
                lineDiscountPaise: 0,
                batchId,
                isManualPrice: true,
              },
            ],
          },
          new Date(currentMs),
          counterId,
          actor,
        );
      } catch (err) {
        mrpError = err;
      }
      expect(mrpError).toBeInstanceOf(CoreError);
      expect((mrpError as CoreError).code).toBe("ABOVE_MRP");
      expect(
        (testDb.sqlite.prepare("SELECT count(*) as c FROM bill").get() as { c: number }).c,
      ).toBe(0);

      // 2. Below cost (₹290 < ₹300) without approval -> APPROVAL_REQUIRED
      let reqError: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                draftLineKey: "line-1",
                itemId: paint.id,
                quantityMilli: 1000,
                ratePaise: 29_000,
                lineDiscountPaise: 0,
                batchId,
                isManualPrice: true,
              },
            ],
          },
          new Date(currentMs),
          counterId,
          actor,
        );
      } catch (err) {
        reqError = err;
      }
      expect(reqError).toBeInstanceOf(CoreError);
      expect((reqError as CoreError).code).toBe("APPROVAL_REQUIRED");
      const reqDetails = (reqError as CoreError).details as {
        subjectType: string;
        subjectId: string;
        subjectFingerprint: string;
        amountPaise: number;
      };

      // 3. Request and approve for ₹290 -> saves, consumes approval, stores approval_id on bill_line
      const approvalFor290 = approvals.request({
        kind: "below_cost",
        subjectType: reqDetails.subjectType,
        subjectId: reqDetails.subjectId,
        subjectFingerprint: reqDetails.subjectFingerprint,
        amountPaise: reqDetails.amountPaise,
        detail: { item: paint.name },
      });
      await approvals.decideAtCounter({
        approvalId: approvalFor290.id,
        approverUserId: ownerId,
        pin: "1256",
        decision: "approve",
      });

      const saved = billing.saveBill(
        {
          clientBillId: randomUUID(),
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [
            {
              draftLineKey: "line-1",
              itemId: paint.id,
              quantityMilli: 1000,
              ratePaise: 29_000,
              lineDiscountPaise: 0,
              batchId,
              isManualPrice: true,
              approvalId: approvalFor290.id,
            },
          ],
        },
        new Date(currentMs),
        counterId,
        actor,
      );
      expect(saved.lines[0]?.approvalId).toBe(approvalFor290.id);
      expect(approvals.get(approvalFor290.id).status).toBe("consumed");

      // 4. Reusing consumed approval -> APPROVAL_INVALID
      let reuseErr: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                draftLineKey: "line-1",
                itemId: paint.id,
                quantityMilli: 1000,
                ratePaise: 29_000,
                lineDiscountPaise: 0,
                batchId,
                isManualPrice: true,
                approvalId: approvalFor290.id,
              },
            ],
          },
          new Date(currentMs),
          counterId,
          actor,
        );
      } catch (err) {
        reuseErr = err;
      }
      expect(reuseErr).toBeInstanceOf(CoreError);
      expect((reuseErr as CoreError).code).toBe("APPROVAL_INVALID");

      // 5. Approval for ₹290 does NOT allow ₹280 -> APPROVAL_INVALID
      const another290 = approvals.request({
        kind: "below_cost",
        subjectType: reqDetails.subjectType,
        subjectId: "line-2",
        subjectFingerprint: reqDetails.subjectFingerprint,
        amountPaise: 29_000,
        detail: { item: paint.name },
      });
      await approvals.decideAtCounter({
        approvalId: another290.id,
        approverUserId: ownerId,
        pin: "1256",
        decision: "approve",
      });

      let mismatchErr: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                draftLineKey: "line-2",
                itemId: paint.id,
                quantityMilli: 1000,
                ratePaise: 28_000, // lower than approved ₹290!
                lineDiscountPaise: 0,
                batchId,
                isManualPrice: true,
                approvalId: another290.id,
              },
            ],
          },
          new Date(currentMs),
          counterId,
          actor,
        );
      } catch (err) {
        mismatchErr = err;
      }
      expect(mismatchErr).toBeInstanceOf(CoreError);
      expect((mismatchErr as CoreError).code).toBe("APPROVAL_INVALID");

      // 6. Expired approval (> 2 minutes later) -> APPROVAL_INVALID
      currentMs += 130_000;
      let expiredErr: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                draftLineKey: "line-2",
                itemId: paint.id,
                quantityMilli: 1000,
                ratePaise: 29_000,
                lineDiscountPaise: 0,
                batchId,
                isManualPrice: true,
                approvalId: another290.id,
              },
            ],
          },
          new Date(currentMs),
          counterId,
          actor,
        );
      } catch (err) {
        expiredErr = err;
      }
      expect(expiredErr).toBeInstanceOf(CoreError);
      expect((expiredErr as CoreError).code).toBe("APPROVAL_INVALID");
    } finally {
      testDb.sqlite.close();
    }
  });
});
