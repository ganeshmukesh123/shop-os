import { CoreError } from "@shopos/core";
import { HeldBillService } from "./HeldBillService";
import { createTestDb } from "../../../../tests/helpers/testDb";

describe("HeldBillService (003 T022)", () => {
  it("enforces max 10 held bills per counter, recalls and removes the row, and isolates counters", () => {
    const testDb = createTestDb();
    try {
      const heldService = new HeldBillService(testDb.db, testDb.ctx);
      const createdIds: string[] = [];

      for (let index = 1; index <= 10; index += 1) {
        const result = heldService.hold(
          { label: `Customer ${index}`, payload: { step: index } },
          new Date(1_700_000_000_000 + index * 1000),
          "C1",
        );
        expect(result.count).toBe(index);
        createdIds.push(result.held.id);
      }

      expect(heldService.list("C1").held).toHaveLength(10);

      // 11th on same counter fails HELD_LIMIT_REACHED
      let caughtError: unknown;
      try {
        heldService.hold({ label: "Eleventh", payload: { step: 11 } }, new Date(), "C1");
      } catch (err) {
        caughtError = err;
      }
      expect(caughtError).toBeInstanceOf(CoreError);
      expect((caughtError as CoreError).code).toBe("HELD_LIMIT_REACHED");

      // Another counter C2 has its own separate quota of 10
      const c2Held = heldService.hold(
        { label: "Counter 2", payload: { c2: true } },
        new Date(),
        "C2",
      );
      expect(c2Held.count).toBe(1);
      expect(heldService.list("C2").held).toHaveLength(1);

      // Recalling a C1 held bill returns its payload and deletes the row
      const recalled = heldService.recall({ id: createdIds[0]! }, "C1");
      expect(recalled.payload).toEqual({ step: 1 });
      expect(heldService.list("C1").held).toHaveLength(9);

      // Recalling the same id again throws NOT_FOUND
      expect(() => heldService.recall({ id: createdIds[0]! }, "C1")).toThrow(CoreError);

      // Cross-counter recall is refused
      expect(() => heldService.recall({ id: c2Held.held.id }, "C1")).toThrow(CoreError);
    } finally {
      testDb.sqlite.close();
    }
  });
});
