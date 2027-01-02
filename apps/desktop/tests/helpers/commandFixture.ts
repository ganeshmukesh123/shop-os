import { CommandGuard, policyFor } from "../../src/main/ipc/guard";

// Older command-specific tests exercise handlers before accounts have been seeded.
// Session and permission tests always use the production guard once accounts exist.
export class CommandFixture extends CommandGuard {
  override authorize(name: string, input?: unknown) {
    policyFor(name);
    if (
      this.needsSetup() &&
      !name.startsWith("session.") &&
      !name.startsWith("users.") &&
      !name.startsWith("roles.") &&
      !name.startsWith("approvals.") &&
      !name.startsWith("audit.") &&
      !name.startsWith("cash.") &&
      name !== "dayClose.summary" &&
      !name.startsWith("reports.") &&
      !name.startsWith("parties.") &&
      !name.startsWith("ledger.") &&
      !name.startsWith("payments.") &&
      !name.startsWith("statements.") &&
      !name.startsWith("reminders.") &&
      !name.startsWith("templates.") &&
      name !== "whatsapp.open" &&
      !name.startsWith("import.parties.")
    )
      return;
    super.authorize(name, input);
  }
}
