import os from "node:os";
import path from "node:path";
import { HeldBillService } from "../services/held/HeldBillService";
import { PriceLinesService } from "../services/billing/PriceLinesService";
import { LedgerService } from "../services/ledger/LedgerService";
import { PartyImportService } from "../services/import/PartyImport";
import { PartyService } from "../services/parties/PartyService";
import { PaymentService } from "../services/payments/PaymentService";
import { ReminderService } from "../services/reminders/ReminderService";
import { StatementService } from "../services/statements/StatementService";
import type { IHtmlRenderer } from "../services/PrintService";
import { ProblemReportService } from "../services/reports/ProblemReportService";
import type { IMicrophoneArm } from "../app/permissionPolicy/permissionPolicy";
import { CashService } from "../services/cash/CashService";
import { DayCloseService } from "../services/cash/DayCloseService";
import { ApprovalService } from "../services/approvals/ApprovalService";
import { AuditService } from "../services/audit/AuditService";
import { UserService } from "../services/users/UserService";
import { OwnerAccess } from "../services/users/OwnerAccess";
import {
  CoreError,
  permissionMode,
  type ApprovalKind,
  type CommandName,
  type PermissionMode,
} from "@shopos/core";
import type { DB } from "../db/connection";
import type { ICtx } from "../db/seed";
import { PermissionRepository } from "../repositories/PermissionRepository";
import { SessionRepository } from "../repositories/SessionRepository";
import { hashPin } from "../session/pinHasher";
import { encodeTestPin, verifyTestPin } from "../session/testPins";
import { SessionManager } from "../session/SessionManager";
import type { Handlers } from "./handlers";
import { FamilyRepository } from "../repositories/FamilyRepository";
import { editsPrice, adjustmentValue } from "./guardValues";
import { toFailure } from "./command";

const REQUEST_KIND_BY_POLICY: Partial<Record<string, ApprovalKind>> = {
  "bill.cancel": "cancel",
  "stock.adjust": "stock_adjust_over_threshold",
};

export const SESSION_POLICY = {
  "session.setupOwner": "public",
  "session.signIn": "public",
  "session.switchUser": "public",
  "session.recoverOwner": "public",
  "session.current": "public",
  "session.lock": "public",
  "session.signOut": "public",
  "session.touch": "session",
} as const;

export const COMMAND_POLICY = {
  ...SESSION_POLICY,
  "users.list": "users.manage",
  "users.save": "users.manage",
  "users.setActive": "users.manage",
  "users.resetPin": "users.manage",
  "roles.list": "users.manage",
  "roles.setPermission": "users.manage",
  "roles.setDiscountLimits": "users.manage",
  "approvals.request": "session",
  "approvals.decideAtCounter": "session",
  "approvals.get": "session",
  "approvals.list": "session",
  "audit.list": "report.profit",
  "audit.verify": "report.profit",
  "audit.export": "data.export",
  "cash.open": "payment.receive",
  "cash.current": "session",
  "cash.out": "payment.receive",
  "cash.in": "payment.receive",
  "cash.startCount": "payment.receive",
  "cash.cancelCount": "payment.receive",
  "cash.close": "payment.receive",
  "dayClose.summary": "session",
  "reports.create": "session",
  "reports.list": "users.manage",
  "reports.setStatus": "users.manage",
  "reports.export": "data.export",
  "reports.armMicrophone": "session",
  "parties.search": "session",
  "parties.create": "bill.create",
  "parties.update": "item.edit",
  "parties.setActive": "item.edit",
  "parties.get": "session",
  "parties.setPrices": "price.edit",
  "parties.recordConsent": "bill.create",
  "ledger.list": "session",
  "ledger.checkCredit": "session",
  "ledger.adjust": "session",
  "ledger.verify": "report.profit",
  "ledger.ageing": "session",
  "payments.receive": "payment.receive",
  "payments.reverse": "payment.receive",
  "payments.list": "session",
  "payments.printReceipt": "session",
  "payments.shareReceipt": "session",
  "statements.build": "session",
  "statements.share": "session",
  "reminders.overdueList": "session",
  "reminders.prepare": "session",
  "templates.list": "session",
  "templates.save": "settings.edit",
  "whatsapp.open": "session",
  "import.parties.preview": "item.edit",
  "import.parties.commit": "item.edit",

  "bills.draft.save": "bill.create",
  "bills.draft.load": "bill.create",
  "bills.price": "bill.create",
  "bills.save": "bill.create",
  "held.hold": "bill.create",
  "held.list": "bill.create",
  "held.recall": "bill.create",
  "bills.list": "bill.create",
  "bills.get": "bill.create",
  "bills.gaps": "bill.create",
  "bills.print": "bill.create",
  "bills.exportPdf": "bill.create",
  "tint.machine.lastPrice": "bill.create",
  "tint.repeat.list": "bill.create",
  "bills.cancel": "bill.cancel",
  "stock.adjust": "stock.adjust",
  "settings.update": "settings.edit",
  "system.pickFolder": "settings.edit",
  "system.pickBackupFile": "settings.edit",
  "backup.planRestore": "settings.edit",
  "backup.restore": "settings.edit",
  "backup.run": "data.export",
  "labels.exportPdf": "data.export",
  "system.pickPdfPath": "data.export",
  "tint.charges.save": "price.edit",
  "catalogue.categories.save": "item.edit",
  "catalogue.brands.save": "item.edit",
  "families.previewVariants": "item.edit",
  "families.create": "item.edit",
  "families.update": "item.edit",
  "families.addVariants": "item.edit",
  "variants.update": "item.edit",
  "variants.setActive": "item.edit",
  "families.saveEdit": "item.edit",
  "variants.setConversions": "item.edit",
  "import.pickFile": "item.edit",
  "import.items.preview": "item.edit",
  "import.items.commit": "item.edit",
  "import.preview.rows": "item.edit",
  "import.shades.preview": "item.edit",
  "import.shades.commit": "item.edit",
  "labels.print": "item.edit",
  "items.checkDuplicates": "item.edit",
  "items.merge": "item.edit",
  "items.merge.reverse": "item.edit",
  "items.merge.list": "item.edit",
  "exceptions.resolve": "item.edit",
  "variants.setBarcodes": "item.edit",
  "variants.setSearchNames": "item.edit",
  "tint.shades.add": "item.edit",
  "tint.customShade.save": "item.edit",
  "tint.formula.saveVersion": "item.edit",
  "items.create": "item.edit",
  "items.update": "item.edit",
  "catalogue.categories.list": "session",
  "catalogue.brands.list": "session",
  "catalogue.units.list": "session",
  "families.get": "session",
  "items.search": "session",
  "families.grid": "session",
  "items.counts": "session",
  "items.listRows": "session",
  "items.lookupBarcode": "session",
  "exceptions.list": "session",
  "items.history": "session",
  "backup.status": "session",
  "settings.get": "session",
  "settings.clockCheck": "session",
  "tint.shades.search": "session",
  "tint.resolve": "session",
  "tint.formulas.list": "session",
  "tint.charges.list": "session",
  "items.list": "session",
  "settings.getTheme": "public",
  "settings.setTheme": "session",
} as const satisfies Record<CommandName, string>;

export function policyFor(name: string) {
  if (Object.hasOwn(SESSION_POLICY, name))
    return SESSION_POLICY[name as keyof typeof SESSION_POLICY];
  if (!Object.hasOwn(COMMAND_POLICY, name))
    throw new CoreError("PERMISSION_DENIED", "Unknown command policy.");
  return COMMAND_POLICY[name as CommandName];
}
export function checkSession(policy: string, state: { user?: { id: string }; isLocked: boolean }) {
  if (policy === "public") return;
  if (!state.user) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
  if (state.isLocked) throw new CoreError("SESSION_LOCKED", "Unlock the counter.");
}
export class CommandGuard {
  private readonly variants: FamilyRepository;
  readonly session: SessionManager;
  private readonly permissions: PermissionRepository;
  readonly users: SessionRepository;
  readonly userAdmin: UserService;
  readonly ownerAccess: OwnerAccess;
  readonly approvals: ApprovalService;
  readonly audit: AuditService;
  readonly cash: CashService;
  readonly dayClose: DayCloseService;
  readonly reports: ProblemReportService;
  readonly ledger: LedgerService;
  readonly parties: PartyService;
  readonly payments: PaymentService;
  readonly statements: StatementService;
  readonly reminders: ReminderService;
  readonly partyImports: PartyImportService;
  readonly priceLines: PriceLinesService;
  readonly heldBills: HeldBillService;
  private readonly disposable: boolean;
  constructor(
    db: DB,
    ctx: ICtx,
    testPins = false,
    options?: { dataDir?: string; microphoneArm?: IMicrophoneArm; htmlRenderer?: IHtmlRenderer },
  ) {
    this.disposable = import.meta.env.DEV && testPins;
    const encode = import.meta.env.DEV && testPins ? encodeTestPin : hashPin;
    const checkPin = import.meta.env.DEV && testPins ? verifyTestPin : undefined;
    this.variants = new FamilyRepository(db, ctx);
    this.users = new SessionRepository(db, ctx);
    this.permissions = new PermissionRepository(db, ctx);
    const audit = new AuditService(db, ctx);
    this.audit = audit;
    this.session = new SessionManager(this.users, Date.now, checkPin, audit);
    this.userAdmin = new UserService(db, ctx, this.session, { audit, encodePin: encode });
    this.ownerAccess = new OwnerAccess(db, ctx, this.session, { audit, encodePin: encode });
    this.approvals = new ApprovalService(db, ctx, this.session, { audit, verifyPin: checkPin });
    this.cash = new CashService(db, ctx, this.session, { audit });
    this.dayClose = new DayCloseService(db, ctx);
    const dataDir = options?.dataDir ?? path.join(os.tmpdir(), "shopos-reports-default");
    this.reports = new ProblemReportService(db, ctx, this.session, {
      audit,
      dataDir,
      microphoneArm: options?.microphoneArm,
    });
    this.ledger = new LedgerService(db, ctx);
    this.parties = new PartyService(db, ctx, this.ledger);
    this.payments = new PaymentService(db, ctx, {
      dataDir,
      htmlRenderer: options?.htmlRenderer,
      ledger: this.ledger,
    });
    this.statements = new StatementService(db, ctx, {
      dataDir,
      htmlRenderer: options?.htmlRenderer,
      ledger: this.ledger,
    });
    this.reminders = new ReminderService(db, ctx, {
      ledger: this.ledger,
    });
    this.partyImports = new PartyImportService(db, ctx, {
      ledger: this.ledger,
    });
    this.priceLines = new PriceLinesService(db, ctx);
    this.heldBills = new HeldBillService(db, ctx);
  }
  private checkBackupAccess(name: string) {
    if (
      this.disposable &&
      ["backup.run", "backup.planRestore", "backup.restore", "system.pickBackupFile"].includes(name)
    )
      throw new CoreError(
        "PERMISSION_DENIED",
        "Backup and restore are disabled for disposable shops.",
      );
  }
  needsSetup() {
    return !this.permissions.configured();
  }
  authorize(name: string, input?: unknown) {
    const policy = policyFor(name);
    this.checkBackupAccess(name);
    if (policy === "public") return;
    const state = this.session.current();
    checkSession(policy, state);
    const id = state.user?.id;
    if (!id) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    if (policy === "session") return;
    if (name === "system.pickPdfPath" && this.canExportBill(id)) return;
    if (
      ["bills.list", "bills.get", "bills.gaps"].includes(name) &&
      state.user?.role === "accountant"
    )
      return;
    this.requirePermission(id, policy, input);
    if (editsPrice(this.variants, name, input)) this.requirePermission(id, "price.edit");
  }

  private canExportBill(id: string) {
    const bill = this.permissions.grant(id, "bill.create");
    return bill?.mode === "allow" && bill.thresholdPaise === null;
  }
  private requirePermission(id: string, policy: string, input?: unknown) {
    const grant = this.permissions.grant(id, policy);
    if (!grant) throw new CoreError("PERMISSION_DENIED", "No grant for this action.");
    const rule = { ...grant, mode: grant.mode as PermissionMode };
    const amount =
      policy === "stock.adjust" && rule.mode === "allow" && rule.thresholdPaise !== null
        ? adjustmentValue(this.variants, input)
        : undefined;
    const mode = permissionMode(new Map([[policy, rule]]), policy, amount);
    if (mode === "request") {
      const approvalKind = REQUEST_KIND_BY_POLICY[policy];
      const approvalId =
        input && typeof input === "object" && "approvalId" in input
          ? (input as { approvalId?: unknown }).approvalId
          : undefined;
      if (
        approvalKind &&
        typeof approvalId === "string" &&
        this.approvals.isAdmissibleForGuard(approvalId, approvalKind, id)
      ) {
        return;
      }
      throw new CoreError("APPROVAL_REQUIRED", "Approval required.", {
        kind: approvalKind ?? policy,
        amountPaise: amount ?? null,
      });
    }
    if (mode !== "allow") throw new CoreError("PERMISSION_DENIED", "Action not allowed.");
  }
}

export function guardHandlers(guard: CommandGuard, handlers: Handlers): Handlers {
  return Object.fromEntries(
    Object.entries(handlers).map(([name, handler]) => [
      name,
      async (input: unknown) => {
        try {
          guard.authorize(name, input);
          return await handler(input);
        } catch (error) {
          return toFailure(error);
        }
      },
    ]),
  ) as Handlers;
}
