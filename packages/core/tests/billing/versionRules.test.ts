import { canEditBillOnDate, findCurrentVersion } from "../../src/billing/versionRules";

describe("versionRules (003 T012)", () => {
  it("allows edit on the same business date and refuses next date", () => {
    expect(canEditBillOnDate("2026-05-10", "2026-05-10")).toBe(true);
    expect(canEditBillOnDate("2026-05-10", "2026-05-11")).toBe(false);
  });

  it("picks the unreplaced leaf as current version and detects offline forks", () => {
    const linear = findCurrentVersion([
      { id: "v1", versionNo: 1, previousVersionId: null, billedAt: 1000 },
      { id: "v2", versionNo: 2, previousVersionId: "v1", billedAt: 2000 },
    ]);
    expect(linear.current.id).toBe("v2");
    expect(linear.hasConflict).toBe(false);
    expect(linear.losingLeaves).toEqual([]);

    const forked = findCurrentVersion([
      { id: "v1", versionNo: 1, previousVersionId: null, billedAt: 1000, hlc: "001" },
      { id: "v2a", versionNo: 2, previousVersionId: "v1", billedAt: 2000, hlc: "002" },
      { id: "v2b", versionNo: 2, previousVersionId: "v1", billedAt: 2100, hlc: "003" },
    ]);
    expect(forked.current.id).toBe("v2b");
    expect(forked.hasConflict).toBe(true);
    expect(forked.losingLeaves.map((row) => row.id)).toEqual(["v2a"]);
  });
});
