import { MANAGER_DELEGABLE_KINDS, type PermissionMode } from "@shopos/core";

export const PERMISSION_ORDER: readonly string[] = [
  "bill.create",
  "quote.create",
  "discount.give",
  "bill.below_cost",
  "bill.cancel",
  "return.without_bill",
  "credit.over_limit",
  "payment.receive",
  "stock.receive",
  "stock.move",
  "stock.count",
  "stock.adjust",
  "item.edit",
  "price.edit",
  "tier.edit",
  "report.profit",
  "data.export",
  "settings.edit",
  "users.manage",
  "bill.edit_same_day",
];

export const PERMISSION_MODES: readonly PermissionMode[] = ["allow", "request", "deny"];

export const DELEGABLE_KINDS = MANAGER_DELEGABLE_KINDS;

export const ROLES_TEST_IDS = {
  section: "roles-screen-section",
  loadingText: "roles-screen-loading-text",
  errorMessage: "roles-screen-error-message",
  permissionRow: "roles-screen-permission-row",
  modeSelect: "roles-screen-mode-select",
  thresholdInput: "roles-screen-threshold-input",
  saveThresholdButton: "roles-screen-save-threshold-button",
  limitRow: "roles-screen-limit-row",
  discountPercentInput: "roles-screen-discount-percent-input",
  discountRupeesInput: "roles-screen-discount-rupees-input",
  saveLimitsButton: "roles-screen-save-limits-button",
  delegationCheckbox: "roles-screen-delegation-checkbox",
} as const;
