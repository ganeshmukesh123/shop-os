import { readPartyImportRows } from "../../src/khata/partyImportRows";

describe("readPartyImportRows (T041)", () => {
  const header = [
    "name",
    "type",
    "phones",
    "address",
    "area",
    "pin",
    "gstin",
    "tier",
    "limit",
    "days",
    "opening_balance",
    "as_of_date",
  ];

  it("maps all 12 columns, totals good rows including negative advances, reports row/col errors, and groups duplicate phones and near-identical names", () => {
    const result = readPartyImportRows(
      [
        header,
        [
          "Sharma Builders",
          "contractor",
          "98765 43210, 91234 56789",
          "12 MG Road",
          "Civil Lines",
          "400001",
          "27AAPFU0939F1Z5",
          "contractor",
          "50000",
          "30",
          "15000.50",
          "2026-04-01",
        ],
        [
          "Sharma Builder", // near-identical name + same phone as row 2
          "contractor",
          "9876543210",
          "",
          "",
          "",
          "",
          "retail",
          "20000",
          "15",
          "-2500.50",
          "2026-04-01",
        ],
        // Bad row: invalid phone, invalid pin, invalid opening balance
        [
          "Bad Party",
          "customer",
          "12345",
          "",
          "",
          "4000",
          "",
          "retail",
          "1000",
          "30",
          "not-a-number",
          "2026-04-01",
        ],
      ],
      { defaultAsOfDate: "2026-04-01" },
    );

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]!.phones).toEqual([
      { phone: "9876543210", isPrimary: true },
      { phone: "9123456789", isPrimary: false },
    ]);
    expect(result.rows[0]!.creditLimitPaise).toBe(5_000_000);
    expect(result.rows[0]!.openingBalancePaise).toBe(1_500_050);
    expect(result.rows[1]!.openingBalancePaise).toBe(-250_050);
    // Total of good rows: ₹15,000.50 - ₹2,500.50 = ₹12,500.00
    expect(result.openingTotalPaise).toBe(1_250_000);

    // Row 4 errors carry exact row number and column names
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 4, column: "phones" }),
        expect.objectContaining({ row: 4, column: "pin" }),
        expect.objectContaining({ row: 4, column: "opening_balance" }),
      ]),
    );

    // Duplicate groups detect both shared phone and near-identical name
    expect(result.duplicateGroups).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: "same_phone", key: "9876543210" }),
        expect.objectContaining({ reason: "similar_name" }),
      ]),
    );
  });
});
