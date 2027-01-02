import { z } from "zod";
import {
  buildWhatsAppUrl,
  CoreError,
  type ILedgerCommands,
  type IPartyCommands,
  type IPartyImportCommands,
  type IPaymentCommands,
  type IStatementCommands,
} from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers, IShell } from "./handlers";
import { cmd, none } from "./command";

const partyTypeSchema = z.enum(["customer", "contractor", "dealer", "distributor", "staff"]);
const consentPurposeSchema = z.enum(["transactional", "marketing"]);
const consentSourceSchema = z.enum(["counter", "import", "party_page"]);
const phoneItemSchema = z
  .object({ phone: z.string().min(1).max(30), isPrimary: z.boolean() })
  .strict();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const searchInput = z
  .object({
    query: z.string().max(120).optional(),
    type: partyTypeSchema.optional(),
    includeInactive: z.boolean().optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .strict();

const createPartyInput = z
  .object({
    type: partyTypeSchema,
    name: z.string().min(1).max(80),
    phones: z.array(phoneItemSchema).max(10),
    address: z.string().max(200).nullable().optional(),
    area: z.string().max(60).nullable().optional(),
    pinCode: z.string().max(10).nullable().optional(),
    gstin: z.string().max(20).nullable().optional(),
    tierCode: z.string().min(1).max(40).optional(),
    creditLimitPaise: z.number().int().min(0).nullable().optional(),
    creditDays: z.number().int().min(0).max(365).nullable().optional(),
    referredByPartyId: z.string().min(1).max(80).nullable().optional(),
    notes: z.string().max(500).nullable().optional(),
    consent: z
      .object({ transactional: z.boolean().optional(), marketing: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const updatePartyInput = createPartyInput
  .omit({ consent: true })
  .partial()
  .extend({ id: z.string().min(1).max(80) })
  .strict();

const setActiveInput = z.object({ id: z.string().min(1).max(80), isActive: z.boolean() }).strict();
const getPartyInput = z.object({ id: z.string().min(1).max(80) }).strict();
const setPricesInput = z
  .object({
    partyId: z.string().min(1).max(80),
    prices: z.array(
      z.object({ itemId: z.string().min(1).max(80), pricePaise: z.number().int().min(0) }).strict(),
    ),
  })
  .strict();
const recordConsentInput = z
  .object({
    partyId: z.string().min(1).max(80),
    purpose: consentPurposeSchema,
    granted: z.boolean(),
    source: consentSourceSchema,
  })
  .strict();

const ledgerListInput = z
  .object({
    partyId: z.string().min(1).max(80),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
  })
  .strict();

const checkCreditInput = z
  .object({
    partyId: z.string().min(1).max(80),
    newCreditPaise: z.number().int().min(0),
  })
  .strict();

const adjustInput = z
  .object({
    partyId: z.string().min(1).max(80),
    amountPaise: z.number().int(),
    note: z.string().max(200),
    approvalId: z.string().min(1).max(80).optional(),
  })
  .strict();

const ageingInput = z.object({ partyId: z.string().min(1).max(80).optional() }).strict();

const paymentModeEnum = z.enum(["cash", "upi", "cheque", "bank_transfer"]);

const receivePaymentInput = z
  .object({
    clientPaymentId: z.string().min(1).max(80),
    partyId: z.string().min(1).max(80),
    mode: paymentModeEnum,
    amountPaise: z.number().int(),
    reference: z.string().max(100).nullable().optional(),
    cheque: z
      .object({
        number: z.string().max(40),
        bank: z.string().max(80),
        date: z.string().max(20),
      })
      .strict()
      .nullable()
      .optional(),
    allocateTo: z.array(z.string().min(1).max(80)).max(200).optional(),
  })
  .strict();

const reversePaymentInput = z
  .object({
    paymentId: z.string().min(1).max(80),
    note: z.string().max(200),
  })
  .strict();

const listPaymentsInput = z
  .object({
    partyId: z.string().min(1).max(80).optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
  })
  .strict();

const printReceiptInput = z
  .object({
    id: z.string().min(1).max(80),
    target: z.enum(["receipt", "a4", "a5"]).optional(),
  })
  .strict();

const shareReceiptInput = z.object({ id: z.string().min(1).max(80) }).strict();

const statementBuildInput = z
  .object({
    partyId: z.string().min(1).max(80),
    from: dateSchema,
    to: dateSchema,
  })
  .strict();

const statementShareInput = z
  .object({
    partyId: z.string().min(1).max(80),
    from: dateSchema,
    to: dateSchema,
    templateCode: z.string().min(1).max(60).optional(),
  })
  .strict();

const overdueListInput = z
  .object({
    minDaysOverdue: z.number().int().min(0).max(3650).optional(),
  })
  .strict();

const reminderPrepareInput = z
  .object({
    partyId: z.string().min(1).max(80),
    templateCode: z.string().min(1).max(60),
  })
  .strict();

const templateListInput = z
  .object({
    kind: z.enum(["statement", "reminder"]).optional(),
  })
  .strict();

const templateSaveInput = z
  .object({
    code: z.string().min(1).max(60),
    kind: z.enum(["statement", "reminder"]),
    language: z.enum(["en", "hi"]),
    body: z.string().min(1).max(1000),
    isActive: z.boolean().optional(),
  })
  .strict();

const whatsappOpenInput = z
  .object({
    phone: z.string().min(1).max(30),
    message: z.string().min(1).max(2000),
  })
  .strict();

const partyImportPreviewInput = z.object({ filePath: z.string().min(1).max(2000) }).strict();
const partyImportCommitInput = z
  .object({
    previewId: z.string().min(1).max(80),
    confirmedTotalPaise: z.number().int(),
  })
  .strict();

function actorOf(guard: CommandGuard) {
  const userId = guard.session.current().user?.id;
  if (!userId) return undefined;
  return { userId, approvals: guard.approvals, audit: guard.audit, cash: guard.cash };
}

export function khataHandlers(
  guard: CommandGuard,
  shell?: IShell,
): Pick<
  Handlers,
  | keyof IPartyCommands
  | keyof ILedgerCommands
  | keyof IPaymentCommands
  | keyof IStatementCommands
  | keyof IPartyImportCommands
> {
  return {
    "parties.search": cmd<"parties.search">(
      searchInput,
      (input: IPartyCommands["parties.search"][0]) => guard.parties.search(input),
    ),
    "parties.create": cmd<"parties.create">(
      createPartyInput,
      (input: IPartyCommands["parties.create"][0]) => guard.parties.create(input, actorOf(guard)),
    ),
    "parties.update": cmd<"parties.update">(
      updatePartyInput,
      (input: IPartyCommands["parties.update"][0]) => guard.parties.update(input, actorOf(guard)),
    ),
    "parties.setActive": cmd<"parties.setActive">(
      setActiveInput,
      (input: IPartyCommands["parties.setActive"][0]) =>
        guard.parties.setActive(input.id, input.isActive, actorOf(guard)),
    ),
    "parties.get": cmd<"parties.get">(getPartyInput, (input: IPartyCommands["parties.get"][0]) =>
      guard.parties.get(input.id),
    ),
    "parties.setPrices": cmd<"parties.setPrices">(
      setPricesInput,
      (input: IPartyCommands["parties.setPrices"][0]) =>
        guard.parties.setPrices(input.partyId, input.prices, actorOf(guard)),
    ),
    "parties.recordConsent": cmd<"parties.recordConsent">(
      recordConsentInput,
      (input: IPartyCommands["parties.recordConsent"][0]) =>
        guard.parties.recordConsent(input, actorOf(guard)),
    ),
    "ledger.list": cmd<"ledger.list">(ledgerListInput, (input: ILedgerCommands["ledger.list"][0]) =>
      guard.ledger.list(input),
    ),
    "ledger.checkCredit": cmd<"ledger.checkCredit">(
      checkCreditInput,
      (input: ILedgerCommands["ledger.checkCredit"][0]) => guard.ledger.checkCredit(input),
    ),
    "ledger.adjust": cmd<"ledger.adjust">(
      adjustInput,
      (input: ILedgerCommands["ledger.adjust"][0]) => {
        const actor = actorOf(guard);
        if (!actor) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
        return guard.ledger.adjust(input, actor);
      },
    ),
    "ledger.verify": cmd<"ledger.verify">(none(), () => guard.ledger.verify()),
    "ledger.ageing": cmd<"ledger.ageing">(
      ageingInput,
      (input: IPaymentCommands["ledger.ageing"][0]) => guard.ledger.ageing(input),
    ),
    "payments.receive": cmd<"payments.receive">(
      receivePaymentInput,
      (input: IPaymentCommands["payments.receive"][0]) =>
        guard.payments.receive(input, actorOf(guard)),
    ),
    "payments.reverse": cmd<"payments.reverse">(
      reversePaymentInput,
      (input: IPaymentCommands["payments.reverse"][0]) =>
        guard.payments.reverse(input, actorOf(guard)),
    ),
    "payments.list": cmd<"payments.list">(
      listPaymentsInput,
      (input: IPaymentCommands["payments.list"][0]) => guard.payments.list(input),
    ),
    "payments.printReceipt": cmd<"payments.printReceipt">(
      printReceiptInput,
      (input: IPaymentCommands["payments.printReceipt"][0]) =>
        guard.payments.printReceipt(input.id, input.target),
    ),
    "payments.shareReceipt": cmd<"payments.shareReceipt">(
      shareReceiptInput,
      (input: IPaymentCommands["payments.shareReceipt"][0]) =>
        guard.payments.shareReceipt(input.id, actorOf(guard)),
    ),
    "statements.build": cmd<"statements.build">(
      statementBuildInput,
      (input: IStatementCommands["statements.build"][0]) => guard.statements.build(input),
    ),
    "statements.share": cmd<"statements.share">(
      statementShareInput,
      (input: IStatementCommands["statements.share"][0]) =>
        guard.statements.share(input, actorOf(guard)),
    ),
    "reminders.overdueList": cmd<"reminders.overdueList">(
      overdueListInput,
      (input: IStatementCommands["reminders.overdueList"][0]) => guard.reminders.overdueList(input),
    ),
    "reminders.prepare": cmd<"reminders.prepare">(
      reminderPrepareInput,
      (input: IStatementCommands["reminders.prepare"][0]) =>
        guard.reminders.prepare(input, actorOf(guard)),
    ),
    "templates.list": cmd<"templates.list">(
      templateListInput,
      (input: IStatementCommands["templates.list"][0]) => guard.reminders.listTemplates(input),
    ),
    "templates.save": cmd<"templates.save">(
      templateSaveInput,
      (input: IStatementCommands["templates.save"][0]) => guard.reminders.saveTemplate(input),
    ),
    "whatsapp.open": cmd<"whatsapp.open">(
      whatsappOpenInput,
      async (input: IStatementCommands["whatsapp.open"][0]) => {
        const url = buildWhatsAppUrl(input.phone, input.message);
        const opened = shell?.openWhatsApp ? await shell.openWhatsApp(url) : false;
        return { opened, url };
      },
    ),
    "import.parties.preview": cmd<"import.parties.preview">(
      partyImportPreviewInput,
      (input: IPartyImportCommands["import.parties.preview"][0]) =>
        guard.partyImports.preview(input),
    ),
    "import.parties.commit": cmd<"import.parties.commit">(
      partyImportCommitInput,
      (input: IPartyImportCommands["import.parties.commit"][0]) =>
        guard.partyImports.commit(input, actorOf(guard)),
    ),
  };
}
