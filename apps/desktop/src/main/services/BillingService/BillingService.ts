import {
  CoreError,
  billsCancelInput,
  businessDateOf,
  type IBill,
  type IBillLine,
  type BillsCancelInput,
  type BillsListInput,
  type BillsSaveInput,
  type IRecordedNumberGap,
  type IItem,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { BillCancelRepository } from "../../repositories/BillCancelRepository";
import { BillRepository } from "../../repositories/BillRepository";
import { BillSearchRepository } from "../../repositories/BillSearchRepository";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository } from "../../repositories/ItemRepository";
import { NumberGapRepository } from "../../repositories/NumberGapRepository";
import { SalesStatRepository } from "../../repositories/SalesStatRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { StockRepository } from "../../repositories/StockRepository";
import { finalSurvivorOf } from "../barcode";
import { LedgerService } from "../ledger/LedgerService";
import { createPartyLedgerPort } from "../ledger/partyLedgerAdapter";
import { saveBillUseCase } from "../billing/SaveBill";
import { enforceCancelApproval, type IControlActor } from "./billApprovals";

export class BillingService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  /**
   * Validate, then in ONE transaction: take the next number, insert the bill and lines, append one
   * `sale` movement per line, update cached stock and clear the draft. Returns before any printing.
   */
  saveBill(
    raw: BillsSaveInput,
    now: Date = new Date(),
    userId: string | null = null,
    actor?: IControlActor,
  ): { bill: IBill; lines: IBillLine[]; negativeStockItems: IItem[] } {
    return saveBillUseCase(this.db, this.ctx, raw, now, userId, actor);
  }

  /**
   * Cancel a posted bill (FR-017) in ONE transaction: mark it Cancelled with the reason, then append
   * one equal and opposite `sale_cancel` movement per `sale` movement and give the stock back. The bill, its
   * lines and the original `sale` movements are never changed, and its number is never reused.
   */
  cancelBill(
    raw: BillsCancelInput,
    now: Date = new Date(),
    actor?: IControlActor,
  ): { bill: IBill } {
    const input = billsCancelInput.parse(raw);
    const reason = input.reason.trim();
    if (!reason) throw new CoreError("REASON_REQUIRED", "Say why the bill is being cancelled");

    return this.db.transaction((tx) => {
      const bills = new BillRepository(tx, this.ctx);
      const savedBill = bills.get(input.id);
      if (!savedBill) throw new CoreError("NOT_FOUND", "Bill not found");
      const targetBillId = savedBill.bill.id;
      if (actor) {
        enforceCancelApproval(tx, this.ctx, {
          actor,
          billId: targetBillId,
          billNumber: savedBill.bill.number,
          approvalId: input.approvalId,
        });
      }
      const wasPosted = new BillCancelRepository(tx, this.ctx).markCancelled(
        targetBillId,
        reason,
        now.getTime(),
      );
      if (!wasPosted) throw new CoreError("ALREADY_CANCELLED", "This bill is already cancelled");
      if (savedBill.bill.paymentMode === "credit") {
        const profile = new SettingsRepository(tx, this.ctx).get();
        const ledgerPort = createPartyLedgerPort(new LedgerService(this.db, this.ctx));
        ledgerPort.reverseBillCredit(tx, {
          billId: targetBillId,
          businessDate: businessDateOf(now.getTime(), profile.timeZone),
          note: reason,
          userId: actor?.userId ?? null,
          occurredAt: now.getTime(),
        });
      }
      if (
        actor?.cash &&
        savedBill.bill.paymentMode === "cash" &&
        savedBill.bill.grandTotalPaise > 0
      ) {
        actor.cash.record(tx, {
          kind: "cash_sale_reverse",
          amountPaise: -savedBill.bill.grandTotalPaise,
          docType: "bill",
          docId: targetBillId,
          userId: actor.userId,
        });
      }
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "bill.cancel",
          userId: actor.userId,
          entityType: "bill",
          entityId: targetBillId,
          beforeJson: JSON.stringify({ status: "posted" }),
          afterJson: JSON.stringify({ status: "cancelled", cancelReason: reason }),
          reason,
        });
      }

      const stock = new StockRepository(tx, this.ctx);
      const items = new ItemRepository(tx, this.ctx);
      const families = new FamilyRepository(tx, this.ctx);
      // Every sale movement of the current version, the colorants of a tinted can included (spec 002 T062)
      const sales = stock.forBill(targetBillId).filter((movement) => movement.reason === "sale");
      for (const sale of sales) {
        const survivorId = finalSurvivorOf(families, sale.itemId);
        stock.append({
          itemId: survivorId,
          quantityMilli: -sale.quantityMilli,
          reason: "sale_cancel",
          billId: targetBillId,
        });
        items.addStockDelta(survivorId, -sale.quantityMilli);
      }
      new SalesStatRepository(tx, this.ctx).recompute(
        now,
        savedBill.lines.map((savedLine) => savedLine.itemId),
      );
      return { bill: bills.get(targetBillId)!.bill };
    });
  }

  /** Search the saved bills for the bill list (FR-016): newest first, one page at a time. */
  listBills(input: BillsListInput): { bills: IBill[]; total: number } {
    return new BillSearchRepository(this.db, this.ctx).list(input);
  }

  /** The bill numbers a restore lost, for the bill list (FR-013b). */
  listNumberGaps(): IRecordedNumberGap[] {
    return new NumberGapRepository(this.db, this.ctx).list();
  }

  getBill(id: string): { bill: IBill; lines: IBillLine[] } {
    const billWithLines = new BillRepository(this.db, this.ctx).get(id);
    if (!billWithLines) throw new CoreError("NOT_FOUND", "Bill not found");
    return billWithLines;
  }

  saveDraft(payload: unknown): void {
    new BillRepository(this.db, this.ctx).saveDraft(payload);
  }

  loadDraft(): unknown | null {
    return new BillRepository(this.db, this.ctx).loadDraft();
  }
}
