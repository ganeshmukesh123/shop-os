import type { IDraftEvaluation, IDraftLine, IItem, MachineTintRef, TintRef } from "@shopos/core";
import type { IBillForm } from "../../../billForm";

export interface IBillFormState {
  form: IBillForm;
  /** The totals and problems worked out from the lines and the bill discount. */
  evaluation: IDraftEvaluation;
  /** Replaces the whole form: continuing a recovered bill. */
  replaceForm: (nextForm: IBillForm) => void;
  /** A fresh, empty form with a new clientBillId: after a save, or Clear bill. */
  resetForm: () => void;
  updateForm: (
    patch: Partial<
      Pick<IBillForm, "customerName" | "paymentMode" | "partyId" | "partyName" | "tierCode">
    >,
  ) => void;
  updateDraft: (patch: Partial<IBillForm["draft"]>) => void;
  patchLine: (lineKey: string, patch: Partial<IDraftLine>) => void;
  removeLine: (lineKey: string) => void;
  /** Adds a line for the item, or one more of it when it is already on the bill. */
  addItem: (item: IItem) => void;
  /** Spec 002 T064 & Spec 020: a formula-tinted or machine-tinted line of its own */
  addTintedItem: (item: IItem, tinted: ITintedPick) => void;
}

/** What the tinting desk hands the bill: the formula or machine shade, price, and display label. */
export interface ITintedPick {
  tint?: TintRef;
  machineTint?: MachineTintRef;
  ratePaise: number;
  label: string;
}
