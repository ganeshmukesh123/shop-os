import type { IAgeingBuckets, IAgedItem } from "./ageing";
import type { LedgerEntryType } from "./ledgerSum";
import type { IPartyCreditCheckResult } from "./partyCredit";
import type { Paise } from "../money";

export type PartyType = "customer" | "contractor" | "dealer" | "distributor" | "staff";
export type ConsentPurpose = "transactional" | "marketing";
export type ConsentSource = "counter" | "import" | "party_page";

export interface IPartyPhoneInput {
  phone: string;
  isPrimary: boolean;
}

export interface IPartyPhone {
  id: string;
  phone: string;
  isPrimary: boolean;
}

export interface IParty {
  id: string;
  type: PartyType;
  name: string;
  address: string | null;
  area: string | null;
  pinCode: string | null;
  gstin: string | null;
  priceTierId: string;
  tierCode: string;
  creditLimitPaise: Paise | null;
  creditDays: number | null;
  referredByPartyId: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface IPartyWarning {
  code: "SAME_PHONE_AS" | "GSTIN_CHECK_FAILED";
  message: string;
  partyIds?: string[];
}

export interface IPartySearchRow {
  id: string;
  name: string;
  type: PartyType;
  primaryPhone: string | null;
  balancePaise: Paise;
  creditLimitPaise: Paise | null;
  creditDays: number | null;
  isActive: boolean;
  isOverdue: boolean;
}

export interface IPartyConsentRecord {
  id: string;
  partyId: string;
  purpose: ConsentPurpose;
  granted: boolean;
  recordedAt: number;
  source: ConsentSource;
  noticeVersion: string | null;
}

export interface IPartyConsentState {
  transactional: boolean | null;
  marketing: boolean | null;
  records: IPartyConsentRecord[];
}

export interface IPartyPriceRow {
  itemId: string;
  itemName: string;
  pricePaise: Paise;
}

export interface IPartyCreateInput {
  type: PartyType;
  name: string;
  phones: IPartyPhoneInput[];
  address?: string | null;
  area?: string | null;
  pinCode?: string | null;
  gstin?: string | null;
  tierCode?: string;
  creditLimitPaise?: Paise | null;
  creditDays?: number | null;
  referredByPartyId?: string | null;
  notes?: string | null;
  consent?: { transactional?: boolean; marketing?: boolean };
}

export interface IPartyUpdateInput extends Partial<Omit<IPartyCreateInput, "consent">> {
  id: string;
}

export interface ILedgerEntryView {
  id: string;
  partyId: string;
  entryType: LedgerEntryType;
  amountPaise: Paise;
  docType: string | null;
  docId: string | null;
  businessDate: string;
  note: string | null;
  approvalId: string | null;
  occurredAt: number;
  runningBalancePaise: Paise;
  openPaise?: Paise;
}

export interface IPartyCommands {
  "parties.search": [
    { query?: string; type?: PartyType; includeInactive?: boolean; limit?: number },
    { parties: IPartySearchRow[] },
  ];
  "parties.create": [IPartyCreateInput, { party: IParty; warnings: IPartyWarning[] }];
  "parties.update": [IPartyUpdateInput, { party: IParty; warnings: IPartyWarning[] }];
  "parties.setActive": [{ id: string; isActive: boolean }, { party: IParty }];
  "parties.get": [
    { id: string },
    {
      party: IParty;
      phones: IPartyPhone[];
      balancePaise: Paise;
      consent: IPartyConsentState;
      ageing: { buckets: IAgeingBuckets; totalOpenPaise: Paise; bills: IAgedItem[] };
      prices: IPartyPriceRow[];
    },
  ];
  "parties.setPrices": [
    { partyId: string; prices: Array<{ itemId: string; pricePaise: Paise }> },
    { prices: IPartyPriceRow[] },
  ];
  "parties.recordConsent": [
    { partyId: string; purpose: ConsentPurpose; granted: boolean; source: ConsentSource },
    { consent: IPartyConsentRecord },
  ];
}

export interface ILedgerCommands {
  "ledger.list": [
    { partyId: string; from?: string; to?: string },
    { openingPaise: Paise; entries: ILedgerEntryView[]; closingPaise: Paise },
  ];
  "ledger.checkCredit": [{ partyId: string; newCreditPaise: Paise }, IPartyCreditCheckResult];
  "ledger.adjust": [
    { partyId: string; amountPaise: Paise; note: string; approvalId?: string },
    { entry: ILedgerEntryView },
  ];
  "ledger.verify": [
    Record<string, never>,
    {
      partiesChecked: number;
      mismatches: Array<{ partyId: string; storedBalancePaise: Paise; summedBalancePaise: Paise }>;
    },
  ];
}

export const PARTY_COMMAND_NAMES = [
  "parties.search",
  "parties.create",
  "parties.update",
  "parties.setActive",
  "parties.get",
  "parties.setPrices",
  "parties.recordConsent",
] as const satisfies readonly (keyof IPartyCommands)[];

export const LEDGER_COMMAND_NAMES = [
  "ledger.list",
  "ledger.checkCredit",
  "ledger.adjust",
  "ledger.verify",
] as const satisfies readonly (keyof ILedgerCommands)[];
