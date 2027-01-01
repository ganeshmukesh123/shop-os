export type RoleCode = "owner" | "manager" | "counter" | "godown" | "accountant";
export type PermissionMode = "allow" | "request" | "deny";
export interface IPermissionRule {
  mode: PermissionMode;
  thresholdPaise?: number | null;
}

const sales = ["bill.create", "quote.create", "discount.give", "payment.receive"];
const gated = ["bill.below_cost", "bill.cancel", "return.without_bill", "credit.over_limit"];
const stock = ["stock.receive", "stock.move", "stock.count"];
const edits = ["item.edit", "price.edit", "tier.edit", "bill.edit_same_day"];
const reports = ["report.profit", "data.export"];
const admin = ["settings.edit", "users.manage"];
const known = new Set([
  ...sales,
  ...gated,
  ...stock,
  ...edits,
  ...reports,
  ...admin,
  "stock.adjust",
]);

export function seedPermissions(role: RoleCode, adjustmentThresholdPaise: number) {
  const rules = new Map<string, IPermissionRule>();
  for (const key of known) rules.set(key, { mode: "deny" });

  const allowed: Record<RoleCode, string[]> = {
    owner: [...sales, ...edits, ...reports, ...stock, ...admin],
    manager: [...sales, ...edits, ...stock],
    counter: sales,
    accountant: reports,
    godown: stock,
  };
  for (const key of allowed[role]) rules.set(key, { mode: "allow" });
  if (["owner", "manager", "counter"].includes(role)) {
    for (const key of gated) rules.set(key, { mode: "request" });
  }
  if (["owner", "manager", "godown"].includes(role)) rules.set("stock.adjust", { mode: "request" });
  if (
    role === "manager" &&
    Number.isSafeInteger(adjustmentThresholdPaise) &&
    adjustmentThresholdPaise >= 0
  )
    rules.set("stock.adjust", { mode: "allow", thresholdPaise: adjustmentThresholdPaise });
  return rules;
}

export function permissionMode(
  policy: ReadonlyMap<string, IPermissionRule>,
  key: string,
  amountPaise?: number,
): PermissionMode {
  const rule = policy.get(key);
  if (!known.has(key) || !rule) return "deny";
  if (rule.mode !== "allow" || rule.thresholdPaise == null) return rule.mode;
  return amountPaise !== undefined &&
    Number.isSafeInteger(amountPaise) &&
    amountPaise >= 0 &&
    Number.isSafeInteger(rule.thresholdPaise) &&
    amountPaise <= rule.thresholdPaise
    ? "allow"
    : "request";
}
