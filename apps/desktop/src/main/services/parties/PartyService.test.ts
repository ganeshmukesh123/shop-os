import { createTestDb } from "../../../../tests/helpers/testDb";
import { consentRecord, party } from "../../db/schema";
import { InventoryService } from "../InventoryService";
import { PartyService } from "./PartyService";

describe("PartyService (T016, T019)", () => {
  it("creates a party with two phones and one primary, warns on duplicate phone or bad GSTIN, deactivates without deleting, and appends consent rows", () => {
    const testDb = createTestDb();
    try {
      const service = new PartyService(testDb.db, testDb.ctx);
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const createdItem = inventory.createItem({
        name: "Apex Primer 4L",
        unit: "pcs",
        pricePaise: 90_000,
        openingQtyMilli: 10_000,
      });

      const first = service.create({
        type: "contractor",
        name: "Sharma Builders",
        phones: [
          { phone: "+91 98765 43210", isPrimary: true },
          { phone: "91234 56789", isPrimary: false },
        ],
        creditLimitPaise: 5_000_000,
        creditDays: 30,
        consent: { transactional: true, marketing: true },
      });

      expect(first.warnings).toEqual([]);
      expect(first.party.name).toBe("Sharma Builders");
      expect(first.party.creditLimitPaise).toBe(5_000_000);

      const detail = service.get(first.party.id);
      expect(detail.phones).toHaveLength(2);
      expect(detail.phones.filter((phone) => phone.isPrimary)).toHaveLength(1);
      expect(detail.phones[0]!.phone).toBe("9876543210");
      expect(detail.consent.transactional).toBe(true);
      expect(detail.consent.marketing).toBe(true);

      // Same phone on another party gives SAME_PHONE_AS warning, and bad GSTIN gives GSTIN_CHECK_FAILED, still saves.
      const second = service.create({
        type: "customer",
        name: "Sharma Site Office",
        phones: [{ phone: "9876543210", isPrimary: true }],
        gstin: "27AAPFU0939F1Z0", // wrong check digit
      });

      expect(second.warnings.map((warning) => warning.code)).toEqual([
        "SAME_PHONE_AS",
        "GSTIN_CHECK_FAILED",
      ]);
      expect(second.warnings[0]!.message).toContain("Sharma Builders");

      // Search by name and by phone digits.
      expect(service.search({ query: "9876543210" }).parties).toHaveLength(2);
      expect(service.search({ query: "Builders" }).parties.map((row) => row.id)).toEqual([
        first.party.id,
      ]);

      // Party-specific prices.
      const prices = service.setPrices(first.party.id, [
        { itemId: createdItem.item.id, pricePaise: 85_000 },
      ]);
      expect(prices.prices).toEqual([
        { itemId: createdItem.item.id, itemName: "Apex Primer 4L", pricePaise: 85_000 },
      ]);

      // Consent withdrawal appends a new row (never updates old row).
      service.recordConsent({
        partyId: first.party.id,
        purpose: "marketing",
        granted: false,
        source: "party_page",
      });
      const updatedDetail = service.get(first.party.id);
      expect(updatedDetail.consent.marketing).toBe(false);
      expect(testDb.db.select().from(consentRecord).all()).toHaveLength(3);

      // Deactivating never deletes the party row.
      const deactivated = service.setActive(second.party.id, false);
      expect(deactivated.party.isActive).toBe(false);
      expect(testDb.db.select().from(party).all()).toHaveLength(2);
      expect(service.search({ query: "Sharma" }).parties).toHaveLength(1);
      expect(service.search({ query: "Sharma", includeInactive: true }).parties).toHaveLength(2);
    } finally {
      testDb.sqlite.close();
    }
  });
});
