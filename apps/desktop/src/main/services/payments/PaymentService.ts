import fs from "node:fs";
import path from "node:path";
import {
  allocateOldestFirst,
  assertPaise,
  buildWhatsAppUrl,
  businessDateOf,
  CoreError,
  financialYearOfBusinessDate,
  formatRupees,
  reverseAllocations,
  type ILedgerAllocationRecord,
  type ILedgerEntryView,
  type IPaymentRecord,
  type IReceivePaymentInput,
  type PrintTarget,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import { newId, nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { PartyRepository } from "../../repositories/PartyRepository";
import { PaymentRepository } from "../../repositories/PaymentRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import type { IAuditPort } from "../audit/AuditService";
import type { ICashPort } from "../cash/CashService";
import type { IHtmlRenderer } from "../PrintService";
import { pageSpec } from "../billHtml";
import { LedgerService } from "../ledger/LedgerService";
import { renderReceiptHtml } from "./receiptHtml";

export interface IPaymentActor {
  userId: string;
  audit?: IAuditPort;
  cash?: ICashPort;
}

export interface IPaymentServiceOptions {
  dataDir: string;
  htmlRenderer?: IHtmlRenderer;
  ledger?: LedgerService;
  now?: () => number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class PaymentService {
  readonly repo: PaymentRepository;
  readonly ledger: LedgerService;
  private readonly parties: PartyRepository;
  private readonly dataDir: string;
  private readonly htmlRenderer?: IHtmlRenderer;
  private readonly now: () => number;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options: IPaymentServiceOptions,
  ) {
    this.repo = new PaymentRepository(db, ctx);
    this.ledger = options.ledger ?? new LedgerService(db, ctx);
    this.parties = new PartyRepository(db, ctx);
    this.dataDir = options.dataDir;
    this.htmlRenderer = options.htmlRenderer;
    this.now = options.now ?? (() => nowMs());
  }

  private validateModeFields(input: IReceivePaymentInput) {
    assertPaise(input.amountPaise, "payment amount");
    if (input.amountPaise <= 0) {
      throw new CoreError("INVALID_AMOUNT", "Payment amount must be greater than zero.");
    }
    const reference = input.reference?.trim() || null;
    if ((input.mode === "upi" || input.mode === "bank_transfer") && !reference) {
      throw new CoreError(
        "REFERENCE_REQUIRED",
        "Reference number is required for UPI or bank transfer.",
      );
    }
    if (input.mode === "cheque") {
      const chequeNo = input.cheque?.number?.trim() ?? "";
      const chequeBank = input.cheque?.bank?.trim() ?? "";
      const chequeDate = input.cheque?.date?.trim() ?? "";
      if (!chequeNo || !chequeBank || !ISO_DATE_RE.test(chequeDate)) {
        throw new CoreError(
          "CHEQUE_DETAILS_REQUIRED",
          "Cheque number, bank name, and cheque date (YYYY-MM-DD) are required.",
        );
      }
      return { reference, chequeNo, chequeBank, chequeDate };
    }
    return { reference, chequeNo: null, chequeBank: null, chequeDate: null };
  }

  receive(
    input: IReceivePaymentInput,
    actor?: IPaymentActor,
  ): {
    payment: IPaymentRecord;
    entry: ILedgerEntryView;
    allocations: ILedgerAllocationRecord[];
    advancePaise: number;
  } {
    const modeFields = this.validateModeFields(input);

    return this.db.transaction((tx) => {
      // Idempotency by clientPaymentId.
      const existing = this.repo.findByClientPaymentId(tx, input.clientPaymentId);
      if (existing) {
        const existingEntry = this.repo.getPaymentLedgerEntry(tx, existing.id);
        const existingAllocs = existingEntry
          ? this.repo.listAllocationsForSettlingEntry(tx, existingEntry.id)
          : [];
        const allocatedTotal = existingAllocs.reduce((sum, row) => sum + row.amountPaise, 0);
        const runningBalance = this.ledger.repo.getStoredBalance(existing.partyId, tx);
        return {
          payment: existing,
          entry: {
            id: existingEntry?.id ?? existing.id,
            partyId: existing.partyId,
            entryType: "payment",
            amountPaise: -existing.amountPaise,
            docType: "payment",
            docId: existing.id,
            businessDate: existing.businessDate,
            note: existingEntry?.note ?? null,
            approvalId: null,
            occurredAt: existing.receivedAt,
            runningBalancePaise: runningBalance,
          },
          allocations: existingAllocs,
          advancePaise: Math.max(0, existing.amountPaise - allocatedTotal),
        };
      }

      const foundParty = this.parties.getById(input.partyId, tx);
      if (!foundParty) throw new CoreError("NOT_FOUND", "Party not found.");

      if (
        input.mode === "upi" &&
        modeFields.reference &&
        this.repo.hasUpiReference(tx, modeFields.reference)
      ) {
        throw new CoreError("DUPLICATE_REFERENCE", "This UPI reference has already been used.");
      }

      // Validate allocateTo strictly: reject entire payment if any target belongs to another party or is unknown.
      let selectedEntryIds: string[] | undefined;
      if (input.allocateTo && input.allocateTo.length > 0) {
        const foundEntries = this.repo.findDebtEntriesByBillOrEntryIds(tx, input.allocateTo);
        const byRequestedKey = new Map<string, { id: string; partyId: string }>();
        for (const row of foundEntries) {
          byRequestedKey.set(row.id, row);
          if (row.docId) byRequestedKey.set(row.docId, row);
        }
        selectedEntryIds = [];
        for (const requestedId of input.allocateTo) {
          const match = byRequestedKey.get(requestedId);
          if (!match || match.partyId !== input.partyId) {
            throw new CoreError("INVALID_FIELD", "All selected bills must belong to this party.");
          }
          selectedEntryIds.push(match.id);
        }
      }

      const atMs = this.now();
      const profile = new SettingsRepository(tx, this.ctx).get();
      const businessDate = businessDateOf(atMs, profile.timeZone);
      const fy = financialYearOfBusinessDate(businessDate);
      const series = this.repo.nextReceiptSeq(tx, profile.seriesCode, fy, atMs);
      const paymentId = newId();

      this.repo.insertPayment(tx, {
        id: paymentId,
        clientPaymentId: input.clientPaymentId,
        partyId: input.partyId,
        mode: input.mode,
        amountPaise: input.amountPaise,
        reference: modeFields.reference,
        chequeNo: modeFields.chequeNo,
        chequeBank: modeFields.chequeBank,
        chequeDate: modeFields.chequeDate,
        receiptNo: series.receiptNo,
        numberSeriesId: series.numberSeriesId,
        seq: series.seq,
        businessDate,
        receivedAt: atMs,
        userId: actor?.userId ?? null,
      });

      const posted = this.ledger.postInTx(tx, {
        partyId: input.partyId,
        entryType: "payment",
        amountPaise: -input.amountPaise,
        docType: "payment",
        docId: paymentId,
        businessDate,
        note: modeFields.reference ? `${input.mode.toUpperCase()} ${modeFields.reference}` : null,
        userId: actor?.userId ?? null,
        occurredAt: atMs,
      });

      const openDebts = this.ledger.listOpenDebtsInTx(tx, input.partyId).map((item) => ({
        id: item.entry.id,
        businessDate: item.entry.businessDate,
        amountPaise: item.entry.amountPaise,
        openPaise: item.openPaise,
      }));
      const plan = allocateOldestFirst(openDebts, input.amountPaise, selectedEntryIds);
      const allocations: ILedgerAllocationRecord[] = [];
      for (const line of plan.allocations) {
        const record: ILedgerAllocationRecord = {
          settlingEntryId: posted.entry.id,
          settledEntryId: line.settledEntryId,
          amountPaise: line.amountPaise,
        };
        this.ledger.repo.insertAllocation(tx, record, atMs);
        allocations.push(record);
      }

      if (input.mode === "cash" && actor?.cash) {
        actor.cash.record(tx, {
          kind: "cash_receipt",
          amountPaise: input.amountPaise,
          docType: "payment",
          docId: paymentId,
          userId: actor.userId,
        });
      }

      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "payment.receive",
          userId: actor.userId,
          entityType: "payment",
          entityId: paymentId,
          afterJson: JSON.stringify({
            partyId: input.partyId,
            mode: input.mode,
            amountPaise: input.amountPaise,
            receiptNo: series.receiptNo,
          }),
        });
      }

      const savedPayment = this.repo.getById(paymentId, tx)!;
      return {
        payment: savedPayment,
        entry: {
          id: posted.entry.id,
          partyId: posted.entry.partyId,
          entryType: posted.entry.entryType,
          amountPaise: posted.entry.amountPaise,
          docType: posted.entry.docType,
          docId: posted.entry.docId,
          businessDate: posted.entry.businessDate,
          note: posted.entry.note,
          approvalId: posted.entry.approvalId,
          occurredAt: posted.entry.occurredAt,
          runningBalancePaise: posted.balancePaise,
        },
        allocations,
        advancePaise: plan.unallocatedPaise,
      };
    });
  }

  reverse(
    input: { paymentId: string; note: string },
    actor?: IPaymentActor,
  ): { entry: ILedgerEntryView; allocations: ILedgerAllocationRecord[] } {
    const trimmedNote = input.note.trim();
    if (!trimmedNote)
      throw new CoreError("NOTE_REQUIRED", "A reason is required to reverse a payment.");

    return this.db.transaction((tx) => {
      const existing = this.repo.getById(input.paymentId, tx);
      if (!existing) throw new CoreError("NOT_FOUND", "Payment not found.");
      if (this.repo.hasReversal(tx, input.paymentId)) {
        throw new CoreError("ALREADY_REVERSED", "This payment has already been reversed.");
      }

      const atMs = this.now();
      const profile = new SettingsRepository(tx, this.ctx).get();
      const businessDate = businessDateOf(atMs, profile.timeZone);
      const posted = this.ledger.postInTx(tx, {
        partyId: existing.partyId,
        entryType: "payment_reverse",
        amountPaise: existing.amountPaise,
        docType: "payment",
        docId: existing.id,
        businessDate,
        note: trimmedNote,
        userId: actor?.userId ?? null,
        occurredAt: atMs,
      });

      const originalEntry = this.repo.getPaymentLedgerEntry(tx, existing.id);
      const activeAllocations = originalEntry
        ? this.repo.listAllocationsForSettlingEntry(tx, originalEntry.id)
        : [];
      const reversals = reverseAllocations(activeAllocations);
      for (const row of reversals) {
        this.ledger.repo.insertAllocation(tx, row, atMs);
      }

      if (existing.mode === "cash" && actor?.cash) {
        actor.cash.record(tx, {
          kind: "cash_refund",
          amountPaise: -existing.amountPaise,
          docType: "payment",
          docId: existing.id,
          userId: actor.userId,
        });
      }

      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "payment.reverse",
          userId: actor.userId,
          entityType: "payment",
          entityId: existing.id,
          afterJson: JSON.stringify({ paymentId: existing.id, amountPaise: existing.amountPaise }),
          reason: trimmedNote,
        });
      }

      return {
        entry: {
          id: posted.entry.id,
          partyId: posted.entry.partyId,
          entryType: posted.entry.entryType,
          amountPaise: posted.entry.amountPaise,
          docType: posted.entry.docType,
          docId: posted.entry.docId,
          businessDate: posted.entry.businessDate,
          note: posted.entry.note,
          approvalId: posted.entry.approvalId,
          occurredAt: posted.entry.occurredAt,
          runningBalancePaise: posted.balancePaise,
        },
        allocations: reversals,
      };
    });
  }

  list(input: { partyId?: string; from?: string; to?: string }): { payments: IPaymentRecord[] } {
    return { payments: this.repo.listPayments(input) };
  }

  async printReceipt(id: string, target: PrintTarget = "receipt"): Promise<{ printed: boolean }> {
    const found = this.repo.getById(id);
    if (!found) throw new CoreError("NOT_FOUND", "Payment not found.");
    if (!this.htmlRenderer) throw new CoreError("PRINT_FAILED", "Printer renderer unavailable.");
    const profile = new SettingsRepository(this.db, this.ctx).get();
    const html = renderReceiptHtml(found, profile, target);
    try {
      const result = await this.htmlRenderer.print(html);
      if (!result.success && result.reason && result.reason !== "cancelled") {
        throw new Error(result.reason);
      }
      return { printed: result.success };
    } catch (caughtError) {
      throw new CoreError(
        "PRINT_FAILED",
        `Receipt printing failed: ${caughtError instanceof Error ? caughtError.message : String(caughtError)}`,
      );
    }
  }

  async shareReceipt(
    id: string,
    actor?: IPaymentActor,
  ): Promise<{ pdfPath: string; whatsappUrl: string }> {
    const found = this.repo.getById(id);
    if (!found) throw new CoreError("NOT_FOUND", "Payment not found.");
    const phones = this.parties.listPhones(found.partyId);
    const primary = phones.find((row) => row.isPrimary) ?? phones[0];
    if (!primary) throw new CoreError("NO_PHONE", "Add a phone number for this party first.");

    const profile = new SettingsRepository(this.db, this.ctx).get();
    const html = renderReceiptHtml(found, profile, "receipt");
    const receiptsDir = path.join(this.dataDir, "receipts");
    fs.mkdirSync(receiptsDir, { recursive: true });
    const safeName = found.receiptNo.replace(/[^A-Za-z0-9_-]/g, "-");
    const pdfPath = path.join(receiptsDir, `${safeName}.pdf`);

    if (this.htmlRenderer) {
      const spec = pageSpec("receipt", profile);
      const pdfBytes = await this.htmlRenderer.toPdf(html, spec.paper, spec.widthMm);
      fs.writeFileSync(pdfPath, pdfBytes);
    } else {
      fs.writeFileSync(pdfPath, Buffer.from(html, "utf8"));
    }

    const message = `Namaste ${found.partyName}, received ${formatRupees(found.amountPaise)} (Receipt ${found.receiptNo}) at ${profile.name}. Thank you.`;
    const whatsappUrl = buildWhatsAppUrl(primary.phone, message);
    this.repo.recordReceiptShareLog({
      partyId: found.partyId,
      phone: primary.phone,
      amountPaise: found.amountPaise,
      userId: actor?.userId ?? null,
      preparedAt: this.now(),
    });
    return { pdfPath, whatsappUrl };
  }
}
