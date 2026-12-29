import { expect, it } from "vitest";
import { seedPermissions, permissionMode } from "../../src/control";

const rows = [
  ["bill.create quote.create discount.give payment.receive", "AAADD"],
  ["bill.below_cost bill.cancel return.without_bill credit.over_limit", "RRRDD"],
  ["stock.receive stock.move stock.count", "AADAD"],
  ["stock.adjust", "RADRD"],
  ["item.edit price.edit tier.edit bill.edit_same_day", "AADDD"],
  ["report.profit data.export", "ADDDA"],
  ["settings.edit users.manage", "ADDDD"],
] as const;
const modes = new Map([
  ["A", "allow"],
  ["R", "request"],
  ["D", "deny"],
]);
for (const [keys, cells] of rows)
  for (const key of keys.split(" ")) {
    it(key, () => {
      const roles = ["owner", "manager", "counter", "godown", "accountant"] as const;
      expect(roles.map((role) => permissionMode(seedPermissions(role, 100), key, 100))).toEqual(
        [...cells].map((cell) => modes.get(cell)),
      );
    });
  }
it("requires a known amount within the adjustment limit", () => {
  const policy = seedPermissions("manager", 100);
  for (const amount of [undefined, -1, 101, NaN])
    expect(permissionMode(policy, "stock.adjust", amount)).toBe("request");
  expect(permissionMode(policy, "stock.adjust", 99)).toBe("allow");
  for (const key of ["unknown", "constructor", "__proto__"])
    expect(permissionMode(policy, key)).toBe("deny");
});
