import {
  buildUpiIntent,
  buildWhatsAppUrl,
  CoreError,
  renderMessageTemplate,
  validateTemplatePlaceholders,
  type IMessageTemplateRecord,
  type IOverduePartyRow,
  type IReminderLogRecord,
  type IStatementWarning,
  type MessageLanguage,
  type MessageTemplateKind,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import { nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { PartyRepository } from "../../repositories/PartyRepository";
import { ReminderRepository } from "../../repositories/ReminderRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { TemplateRepository } from "../../repositories/TemplateRepository";
import { LedgerService } from "../ledger/LedgerService";

export interface IReminderServiceOptions {
  ledger?: LedgerService;
  now?: () => number;
}

export class ReminderService {
  private readonly parties: PartyRepository;
  private readonly ledger: LedgerService;
  readonly reminders: ReminderRepository;
  readonly templates: TemplateRepository;
  private readonly now: () => number;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options: IReminderServiceOptions = {},
  ) {
    this.parties = new PartyRepository(db, ctx);
    this.ledger = options.ledger ?? new LedgerService(db, ctx);
    this.reminders = new ReminderRepository(db, ctx);
    this.templates = new TemplateRepository(db, ctx);
    this.now = options.now ?? (() => nowMs());
  }

  overdueList(input: { minDaysOverdue?: number; todayBusinessDate?: string } = {}): {
    parties: IOverduePartyRow[];
  } {
    const minDays = input.minDaysOverdue ?? 1;
    const ageing = this.ledger.ageing({ todayBusinessDate: input.todayBusinessDate });
    const overdueParties: IOverduePartyRow[] = [];

    for (const row of ageing.rows) {
      const partyRecord = this.parties.getById(row.partyId);
      if (partyRecord && partyRecord.isActive) {
        const creditDays = partyRecord.creditDays ?? 0;
        const overdueBills = row.bills.filter(
          (billItem) => billItem.openPaise > 0 && billItem.ageDays - creditDays >= minDays,
        );
        if (overdueBills.length > 0) {
          const overduePaise = overdueBills.reduce((sum, item) => sum + item.openPaise, 0);
          const oldest = overdueBills[0]!;
          const maxDaysOverdue = Math.max(
            ...overdueBills.map((billItem) => billItem.ageDays - creditDays),
          );
          const phones = this.parties.listPhones(partyRecord.id);
          const primaryPhone =
            phones.find((item) => item.isPrimary)?.phone ?? phones[0]?.phone ?? null;
          overdueParties.push({
            partyId: partyRecord.id,
            name: partyRecord.name,
            phone: primaryPhone,
            overduePaise,
            oldestBillNo: oldest.billNo ?? null,
            oldestBillDate: oldest.businessDate,
            maxDaysOverdue,
          });
        }
      }
    }

    overdueParties.sort(
      (first, second) =>
        second.maxDaysOverdue - first.maxDaysOverdue || second.overduePaise - first.overduePaise,
    );

    return { parties: overdueParties };
  }

  prepare(
    input: { partyId: string; templateCode: string; todayBusinessDate?: string },
    actor?: { userId: string },
  ): { whatsappUrl: string; log: IReminderLogRecord; warnings: IStatementWarning[] } {
    const foundParty = this.parties.getById(input.partyId);
    if (!foundParty) throw new CoreError("NOT_FOUND", "Party not found.");

    // Reminders are transactional: marketing consent withdrawal never blocks them.
    const phones = this.parties.listPhones(foundParty.id);
    const primary = phones.find((row) => row.isPrimary) ?? phones[0];
    if (!primary) {
      throw new CoreError("NO_PHONE", "Add a phone number for this party first.");
    }

    const template = this.templates.findByCode(input.templateCode);
    if (!template) throw new CoreError("NOT_FOUND", `Template '${input.templateCode}' not found.`);

    const profile = new SettingsRepository(this.db, this.ctx).get();
    const ageing = this.ledger.ageing({
      partyId: foundParty.id,
      todayBusinessDate: input.todayBusinessDate,
    });
    const balancePaise = this.ledger.repo.getStoredBalance(foundParty.id);
    const amountDue = Math.max(0, ageing.rows[0]?.totalOpenPaise ?? balancePaise);
    const oldestBill = ageing.rows[0]?.bills[0]?.billNo ?? "";

    const warnings: IStatementWarning[] = [];
    let upiText = "";
    const configuredVpa = profile.upiVpa?.trim() ?? "";
    if (configuredVpa && amountDue > 0) {
      upiText = buildUpiIntent({
        vpa: configuredVpa,
        payeeName: profile.upiPayeeName?.trim() || profile.name,
        amountPaise: amountDue,
        note: oldestBill ? `Payment for ${oldestBill}` : `Payment to ${profile.name}`,
      });
    } else if (!configuredVpa) {
      warnings.push({
        code: "UPI_NOT_SET_UP",
        message: "Shop UPI ID is not set up; payment link omitted.",
      });
    }

    const message = renderMessageTemplate(template.body, {
      name: foundParty.name,
      amountPaise: amountDue,
      oldestBill,
      upiId: upiText,
      shopName: profile.name,
    }).trim();

    const whatsappUrl = buildWhatsAppUrl(primary.phone, message);
    const log = this.reminders.insertLog({
      partyId: foundParty.id,
      kind: "reminder",
      templateCode: template.code,
      language: template.language,
      channel: "whatsapp_link",
      phone: primary.phone,
      amountPaise: amountDue,
      userId: actor?.userId ?? null,
      preparedAt: this.now(),
    });

    return { whatsappUrl, log, warnings };
  }

  listTemplates(input: { kind?: MessageTemplateKind } = {}): {
    templates: IMessageTemplateRecord[];
  } {
    return { templates: this.templates.list(input.kind) };
  }

  saveTemplate(input: {
    code: string;
    kind: MessageTemplateKind;
    language: MessageLanguage;
    body: string;
    isActive?: boolean;
  }): { templates: IMessageTemplateRecord[] } {
    const trimmedCode = input.code.trim();
    const trimmedBody = input.body.trim();
    if (!trimmedCode || trimmedCode.length > 60) {
      throw new CoreError("INVALID_FIELD", "Template code is required (max 60 chars).");
    }
    if (!trimmedBody || trimmedBody.length > 1000) {
      throw new CoreError("INVALID_FIELD", "Template body must be between 1 and 1,000 characters.");
    }
    validateTemplatePlaceholders(trimmedBody);
    this.templates.upsert({
      code: trimmedCode,
      kind: input.kind,
      language: input.language,
      body: trimmedBody,
      isActive: input.isActive ?? true,
    });
    return { templates: this.templates.list() };
  }
}
