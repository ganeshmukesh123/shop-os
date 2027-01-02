import { z } from "zod";
import { CoreError, type ILedgerCommands, type IPartyCommands } from "@shopos/core";
import type { CommandGuard } from "./guard";
import type { Handlers } from "./handlers";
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

function actorOf(guard: CommandGuard) {
  const userId = guard.session.current().user?.id;
  if (!userId) return undefined;
  return { userId, approvals: guard.approvals, audit: guard.audit };
}

export function khataHandlers(
  guard: CommandGuard,
): Pick<Handlers, keyof IPartyCommands | keyof ILedgerCommands> {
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
  };
}
