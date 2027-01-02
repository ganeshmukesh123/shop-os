import type { RoleCode } from "@shopos/core";

export const ROLE_OPTIONS: readonly RoleCode[] = [
  "owner",
  "manager",
  "counter",
  "godown",
  "accountant",
];

export const USERS_TEST_IDS = {
  section: "users-screen-section",
  loadingText: "users-screen-loading-text",
  errorMessage: "users-screen-error-message",
  addButton: "users-screen-add-button",
  form: "users-screen-form",
  nameInput: "users-screen-name-input",
  roleSelect: "users-screen-role-select",
  pinInput: "users-screen-pin-input",
  discountPercentInput: "users-screen-discount-percent-input",
  discountRupeesInput: "users-screen-discount-rupees-input",
  saveButton: "users-screen-save-button",
  cancelButton: "users-screen-cancel-button",
  userRow: "users-screen-user-row",
  statusBadge: "users-screen-status-badge",
  editButton: "users-screen-edit-button",
  toggleActiveButton: "users-screen-toggle-active-button",
  resetPinButton: "users-screen-reset-pin-button",
  resetPinInput: "users-screen-reset-pin-input",
  confirmResetPinButton: "users-screen-confirm-reset-pin-button",
} as const;
