import * as core from "../src/index";
import { COMMAND_NAMES } from "../src/commands";

/**
 * The renderer-to-main commands in specs/001-shop-os-mvp/contracts/ipc-commands.md plus the native
 * dialogs, then the ones of specs/002-items-variants-tinting/contracts/ipc-commands.md built so far.
 */
const EXPECTED_COMMAND_NAMES = [
  "session.current",
  "session.setupOwner",
  "session.recoverOwner",
  "session.signIn",
  "session.switchUser",
  "session.signOut",
  "session.lock",
  "session.touch",
  "users.list",
  "users.save",
  "users.setActive",
  "users.resetPin",
  "roles.list",
  "roles.setPermission",
  "roles.setDiscountLimits",
  "approvals.request",
  "approvals.decideAtCounter",
  "approvals.get",
  "approvals.list",
  "audit.list",
  "audit.verify",
  "audit.export",
  "cash.open",
  "cash.current",
  "cash.out",
  "cash.in",
  "cash.startCount",
  "cash.cancelCount",
  "cash.close",
  "dayClose.summary",
  "reports.create",
  "reports.list",
  "reports.setStatus",
  "reports.export",
  "reports.armMicrophone",
  "parties.search",
  "parties.create",
  "parties.update",
  "parties.setActive",
  "parties.get",
  "parties.setPrices",
  "parties.recordConsent",
  "ledger.list",
  "ledger.checkCredit",
  "ledger.adjust",
  "ledger.verify",
  "ledger.ageing",
  "payments.receive",
  "payments.reverse",
  "payments.list",
  "payments.printReceipt",
  "payments.shareReceipt",
  "statements.build",
  "statements.share",
  "reminders.overdueList",
  "reminders.prepare",
  "templates.list",
  "templates.save",
  "whatsapp.open",
  "import.parties.preview",
  "import.parties.commit",
  "bills.price",
  "held.hold",
  "held.list",
  "held.recall",
  "items.list",
  "items.create",
  "items.update",
  "stock.adjust",
  "bills.draft.save",
  "bills.draft.load",
  "bills.save",
  "bills.list",
  "bills.get",
  "bills.cancel",
  "bills.gaps",
  "bills.print",
  "bills.exportPdf",
  "settings.get",
  "settings.update",
  "settings.clockCheck",
  "settings.getTheme",
  "settings.setTheme",
  "backup.run",
  "backup.status",
  "backup.planRestore",
  "backup.restore",
  "system.pickFolder",
  "system.pickBackupFile",
  "system.pickPdfPath",
  "catalogue.categories.list",
  "catalogue.categories.save",
  "catalogue.brands.list",
  "catalogue.brands.save",
  "catalogue.units.list",
  "families.previewVariants",
  "families.create",
  "families.get",
  "families.update",
  "families.addVariants",
  "variants.update",
  "variants.setActive",
  "variants.setConversions",
  "items.search",
  "families.grid",
  "families.saveEdit",
  "items.counts",
  "items.listRows",
  "items.lookupBarcode",
  "items.checkDuplicates",
  "items.merge",
  "items.merge.reverse",
  "items.merge.list",
  "exceptions.list",
  "exceptions.resolve",
  "variants.setBarcodes",
  "variants.setSearchNames",
  "items.history",
  "tint.shades.search",
  "tint.shades.add",
  "tint.machine.lastPrice",
  "tint.resolve",
  "tint.customShade.save",
  "tint.formula.saveVersion",
  "tint.repeat.list",
  "tint.charges.list",
  "tint.charges.save",
  "tint.formulas.list",
  "import.pickFile",
  "import.preview.rows",
  "import.items.preview",
  "import.items.commit",
  "import.shades.preview",
  "import.shades.commit",
  "labels.exportPdf",
  "labels.print",
];

describe("command list", () => {
  it("names exactly the commands of the contract, in contract order", () => {
    expect([...COMMAND_NAMES]).toEqual(EXPECTED_COMMAND_NAMES);
  });

  it("has no duplicate command name", () => {
    expect(new Set(COMMAND_NAMES).size).toBe(COMMAND_NAMES.length);
  });

  it("uses the area.action form for every command", () => {
    expect(
      COMMAND_NAMES.every((commandName) => /^[a-z][A-Za-z]*\.[A-Za-z.]+$/.test(commandName)),
    ).toBe(true);
  });
});

describe("package entry point", () => {
  it("re-exports the rules, the schemas and the command list", () => {
    expect(core.CoreError).toBeTypeOf("function");
    expect(core.formatRupees).toBeTypeOf("function");
    expect(core.parseQuantity).toBeTypeOf("function");
    expect(core.computeBill).toBeTypeOf("function");
    expect(core.foldMovements).toBeTypeOf("function");
    expect(core.financialYear).toBeTypeOf("function");
    expect(core.evaluateDraft).toBeTypeOf("function");
    expect(core.billsSaveInput).toBeTypeOf("object");
    expect(core.COMMAND_NAMES).toBe(COMMAND_NAMES);
  });

  it("exposes a CoreError that carries a stable code", () => {
    const error = new core.CoreError("EMPTY_BILL", "a bill needs at least one line");
    expect(error.code).toBe("EMPTY_BILL");
    expect(error.name).toBe("CoreError");
    expect(error).toBeInstanceOf(Error);
  });
});
