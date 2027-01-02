import type { IDraftBill, PaymentMode } from "@shopos/core";

export interface IBillForm {
  /** Made when the bill is started; sent with the save so a retry can never create a second bill. */
  clientBillId: string;
  draft: IDraftBill;
  partyId?: string | null;
  partyName?: string;
  tierCode?: string | null;
  customerName: string;
  paymentMode: PaymentMode;
}
