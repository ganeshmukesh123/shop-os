import { randomUUID } from "node:crypto";
import { TINTING_SYSTEM_KEY, type BillLineInput, type IDraftLine } from "@shopos/core";
import { MILLISECONDS_PER_HOUR } from "./constants";
import {
  DEMO_BILLS,
  DEMO_DRAFT_CUSTOMER,
  DEMO_DRAFT_LINES,
  type IDemoBill,
  type IDemoBillLine,
} from "./demoBills";
import { idOf } from "./idOf";
import type { DemoFormulaIds, DemoItemIds, DemoMachineShadeIds, IDemoServices } from "./types";

interface IBillContext {
  services: IDemoServices;
  itemIds: DemoItemIds;
  formulaIds: DemoFormulaIds;
  machineShadeIds: DemoMachineShadeIds;
}

function toLineInput(context: IBillContext, demoLine: IDemoBillLine): BillLineInput {
  const tint = demoLine.shadeName
    ? { formulaId: idOf(context.formulaIds, demoLine.shadeName) }
    : undefined;
  const machineTint = demoLine.machineShadeCode
    ? { shadeId: idOf(context.machineShadeIds, demoLine.machineShadeCode) }
    : undefined;
  const itemId =
    demoLine.itemName === "Tinting" ? TINTING_SYSTEM_KEY : idOf(context.itemIds, demoLine.itemName);
  return {
    itemId,
    quantityMilli: demoLine.quantityMilli,
    ratePaise: demoLine.ratePaise,
    lineDiscountPaise: demoLine.lineDiscountPaise ?? 0,
    enteredUom: demoLine.enteredUom,
    tint,
    machineTint,
  };
}

/** Saved through the counter's own use case at a past time; the cancelled one an hour later. */
function saveDemoBill(context: IBillContext, demoBill: IDemoBill, seedTime: Date): void {
  const billedAt = new Date(seedTime.getTime() - demoBill.hoursAgo * MILLISECONDS_PER_HOUR);
  const { bill } = context.services.billing.saveBill(
    {
      clientBillId: randomUUID(),
      customerName: demoBill.customerName,
      paymentMode: demoBill.paymentMode,
      billDiscountPaise: demoBill.billDiscountPaise,
      lines: demoBill.lines.map((demoLine) => toLineInput(context, demoLine)),
    },
    billedAt,
  );
  const cancelReason = demoBill.cancelReason;
  const isCancelled = cancelReason !== undefined;
  if (isCancelled) {
    const cancelledAt = new Date(billedAt.getTime() + MILLISECONDS_PER_HOUR);
    context.services.billing.cancelBill({ id: bill.id, reason: cancelReason }, cancelledAt);
  }
}

function toDraftLine(
  itemIds: DemoItemIds,
  draftLine: (typeof DEMO_DRAFT_LINES)[number],
): IDraftLine {
  return {
    key: randomUUID(),
    itemId: idOf(itemIds, draftLine.itemName),
    name: draftLine.itemName,
    unit: draftLine.unit,
    allowsDecimal: false,
    qty: draftLine.qty,
    rate: draftLine.rate,
    disc: "",
    discMode: "rupees",
  };
}

/** The same shape the bill screen autosaves, so "Recover bill" offers it at the next start. */
function saveDemoDraft(services: IDemoServices, itemIds: DemoItemIds): void {
  services.billing.saveDraft({
    clientBillId: randomUUID(),
    draft: {
      lines: DEMO_DRAFT_LINES.map((draftLine) => toDraftLine(itemIds, draftLine)),
      billDisc: "",
      billDiscMode: "rupees",
    },
    customerName: DEMO_DRAFT_CUSTOMER,
    paymentMode: "cash",
  });
}

/** Eight past bills (one cancelled, one tinted, one by the roll, one into negative stock), then a draft. */
export function seedDemoBills(context: IBillContext, seedTime: Date): void {
  DEMO_BILLS.forEach((demoBill) => saveDemoBill(context, demoBill, seedTime));
  saveDemoDraft(context.services, context.itemIds);
}
