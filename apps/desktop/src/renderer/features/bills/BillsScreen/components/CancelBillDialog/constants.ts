/** The longest reason the cancel command accepts (bills.cancel, contract ipc-commands.md). */
export const CANCEL_REASON_MAX_LENGTH = 200;

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const CANCEL_BILL_DIALOG_TEST_IDS = {
  dialog: "cancel-bill-dialog-dialog",
  effectText: "cancel-bill-dialog-effect-text",
  errorMessage: "cancel-bill-dialog-error-message",
} as const;
