import { ageOpenItems } from "../../src";

describe("ageing (T005)", () => {
  it("places items into 0-30, 31-60, 61-90, and over 90 buckets with day 30 vs day 31 boundary", () => {
    const today = "2027-04-01";
    const result = ageOpenItems(
      [
        { id: "d30", businessDate: "2027-03-02", openPaise: 100_000 }, // 30 days
        { id: "d31", businessDate: "2027-03-01", openPaise: 200_000 }, // 31 days
        { id: "d75", businessDate: "2027-01-16", openPaise: 300_000 }, // 75 days
        { id: "d100", businessDate: "2026-12-22", openPaise: 400_000 }, // 100 days
        { id: "settled", businessDate: "2026-10-01", openPaise: 0 },
      ],
      today,
    );

    expect(result.buckets).toEqual({
      d0to30: 100_000,
      d31to60: 200_000,
      d61to90: 300_000,
      over90: 400_000,
    });
    expect(result.totalOpenPaise).toBe(1_000_000);
    expect(result.items.find((item) => item.id === "d30")?.bucket).toBe("d0to30");
    expect(result.items.find((item) => item.id === "d31")?.bucket).toBe("d31to60");
  });

  it("supports custom cut points from shop settings", () => {
    const result = ageOpenItems(
      [
        { id: "a", businessDate: "2027-03-17", openPaise: 50_000 }, // 15 days
        { id: "b", businessDate: "2027-03-16", openPaise: 60_000 }, // 16 days
      ],
      "2027-04-01",
      [15, 45, 75],
    );
    expect(result.buckets).toEqual({
      d0to30: 50_000,
      d31to60: 60_000,
      d61to90: 0,
      over90: 0,
    });
  });
});
