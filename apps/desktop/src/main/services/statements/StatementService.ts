import fs from "node:fs";
import path from "node:path";
import {
  buildUpiIntent,
  buildWhatsAppUrl,
  CoreError,
  renderMessageTemplate,
  type IPartyStatementView,
  type IReminderLogRecord,
  type IStatementWarning,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import { nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { PartyRepository } from "../../repositories/PartyRepository";
import { ReminderRepository } from "../../repositories/ReminderRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { TemplateRepository } from "../../repositories/TemplateRepository";
import type { IHtmlRenderer } from "../PrintService";
import { pageSpec } from "../billHtml";
import { LedgerService } from "../ledger/LedgerService";
import { renderStatementHtml } from "./statementHtml";

export interface IStatementServiceOptions {
  dataDir: string;
  htmlRenderer?: IHtmlRenderer;
  ledger?: LedgerService;
  now?: () => number;
}

export class StatementService {
  private readonly parties: PartyRepository;
  private readonly ledger: LedgerService;
  private readonly reminders: ReminderRepository;
  private readonly templates: TemplateRepository;
  private readonly dataDir: string;
  private readonly htmlRenderer?: IHtmlRenderer;
  private readonly now: () => number;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options: IStatementServiceOptions,
  ) {
    this.parties = new PartyRepository(db, ctx);
    this.ledger = options.ledger ?? new LedgerService(db, ctx);
    this.reminders = new ReminderRepository(db, ctx);
    this.templates = new TemplateRepository(db, ctx);
    this.dataDir = options.dataDir;
    this.htmlRenderer = options.htmlRenderer;
    this.now = options.now ?? (() => nowMs());
  }

  async build(input: {
    partyId: string;
    from: string;
    to: string;
  }): Promise<{ statement: IPartyStatementView; pdfPath: string }> {
    const foundParty = this.parties.getById(input.partyId);
    if (!foundParty) throw new CoreError("NOT_FOUND", "Party not found.");

    const ledgerData = this.ledger.list({
      partyId: input.partyId,
      from: input.from,
      to: input.to,
    });

    const statement: IPartyStatementView = {
      partyId: foundParty.id,
      partyName: foundParty.name,
      fromDate: input.from,
      toDate: input.to,
      openingPaise: ledgerData.openingPaise,
      entries: ledgerData.entries,
      closingPaise: ledgerData.closingPaise,
    };

    const phones = this.parties.listPhones(foundParty.id);
    const primaryPhone = phones.find((row) => row.isPrimary)?.phone ?? phones[0]?.phone ?? null;
    const profile = new SettingsRepository(this.db, this.ctx).get();
    const html = renderStatementHtml(statement, profile, primaryPhone);

    const outDir = path.join(this.dataDir, "statements");
    fs.mkdirSync(outDir, { recursive: true });
    const safeName = foundParty.name.replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 40) || foundParty.id;
    const pdfPath = path.join(outDir, `${safeName}-${input.from}-to-${input.to}.pdf`);

    if (this.htmlRenderer) {
      const spec = pageSpec("a4", profile);
      const pdfBytes = await this.htmlRenderer.toPdf(html, spec.paper, spec.widthMm);
      fs.writeFileSync(pdfPath, pdfBytes);
    } else {
      fs.writeFileSync(pdfPath, Buffer.from(html, "utf8"));
    }

    return { statement, pdfPath };
  }

  async share(
    input: { partyId: string; from: string; to: string; templateCode?: string },
    actor?: { userId: string },
  ): Promise<{
    pdfPath: string;
    whatsappUrl: string;
    log: IReminderLogRecord;
    warnings: IStatementWarning[];
  }> {
    const foundParty = this.parties.getById(input.partyId);
    if (!foundParty) throw new CoreError("NOT_FOUND", "Party not found.");

    const phones = this.parties.listPhones(foundParty.id);
    const primary = phones.find((row) => row.isPrimary) ?? phones[0];
    if (!primary) {
      throw new CoreError("NO_PHONE", "Add a phone number for this party first.");
    }

    const built = await this.build({ partyId: input.partyId, from: input.from, to: input.to });
    const profile = new SettingsRepository(this.db, this.ctx).get();

    const templateCode = input.templateCode ?? "statement_en";
    const template =
      this.templates.findByCode(templateCode) ??
      this.templates.list("statement").find((row) => row.isActive) ??
      null;
    const templateBody =
      template?.body ??
      "Namaste {name}, your account statement from {shop_name} shows a closing balance of {amount}. {upi_id}";

    const warnings: IStatementWarning[] = [];
    let upiText = "";
    const configuredVpa = profile.upiVpa?.trim() ?? "";
    if (configuredVpa && built.statement.closingPaise > 0) {
      upiText = buildUpiIntent({
        vpa: configuredVpa,
        payeeName: profile.upiPayeeName?.trim() || profile.name,
        amountPaise: built.statement.closingPaise,
        note: `Statement ${input.from} to ${input.to}`,
      });
    } else if (!configuredVpa) {
      warnings.push({
        code: "UPI_NOT_SET_UP",
        message: "Shop UPI ID is not set up; payment link omitted.",
      });
    }

    const ageing = this.ledger.ageing({ partyId: foundParty.id });
    const oldestBill = ageing.rows[0]?.bills[0]?.billNo ?? "";

    const message = renderMessageTemplate(templateBody, {
      name: foundParty.name,
      amountPaise: Math.max(0, built.statement.closingPaise),
      oldestBill,
      upiId: upiText,
      shopName: profile.name,
    }).trim();

    const whatsappUrl = buildWhatsAppUrl(primary.phone, message);
    const log = this.reminders.insertLog({
      partyId: foundParty.id,
      kind: "statement",
      templateCode: template?.code ?? templateCode,
      language: template?.language ?? "en",
      channel: "whatsapp_link",
      phone: primary.phone,
      amountPaise: built.statement.closingPaise,
      userId: actor?.userId ?? null,
      preparedAt: this.now(),
    });

    return { pdfPath: built.pdfPath, whatsappUrl, log, warnings };
  }
}
