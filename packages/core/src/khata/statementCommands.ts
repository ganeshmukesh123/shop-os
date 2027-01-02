import type { ILedgerEntryView } from "./partyCommands";
import type { Paise } from "../money";

export type MessageTemplateKind = "statement" | "reminder";
export type MessageLanguage = "en" | "hi";
export type ReminderLogKind = "statement" | "reminder" | "receipt";

export interface IReminderLogRecord {
  id: string;
  partyId: string;
  kind: ReminderLogKind;
  templateCode: string | null;
  language: MessageLanguage | null;
  channel: "whatsapp_link" | "print";
  phone: string;
  amountPaise: Paise;
  preparedAt: number;
}

export interface IMessageTemplateRecord {
  id: string;
  code: string;
  kind: MessageTemplateKind;
  language: MessageLanguage;
  body: string;
  isActive: boolean;
}

export interface IOverduePartyRow {
  partyId: string;
  name: string;
  phone: string | null;
  overduePaise: Paise;
  oldestBillNo: string | null;
  oldestBillDate: string;
  maxDaysOverdue: number;
}

export interface IPartyStatementView {
  partyId: string;
  partyName: string;
  fromDate: string;
  toDate: string;
  openingPaise: Paise;
  entries: ILedgerEntryView[];
  closingPaise: Paise;
}

export interface IStatementWarning {
  code: "UPI_NOT_SET_UP";
  message: string;
}

export interface IStatementCommands {
  "statements.build": [
    { partyId: string; from: string; to: string },
    { statement: IPartyStatementView; pdfPath: string },
  ];
  "statements.share": [
    { partyId: string; from: string; to: string; templateCode?: string },
    {
      pdfPath: string;
      whatsappUrl: string;
      log: IReminderLogRecord;
      warnings: IStatementWarning[];
    },
  ];
  "reminders.overdueList": [{ minDaysOverdue?: number }, { parties: IOverduePartyRow[] }];
  "reminders.prepare": [
    { partyId: string; templateCode: string },
    {
      whatsappUrl: string;
      log: IReminderLogRecord;
      warnings: IStatementWarning[];
    },
  ];
  "templates.list": [{ kind?: MessageTemplateKind }, { templates: IMessageTemplateRecord[] }];
  "templates.save": [
    {
      code: string;
      kind: MessageTemplateKind;
      language: MessageLanguage;
      body: string;
      isActive?: boolean;
    },
    { templates: IMessageTemplateRecord[] },
  ];
  "whatsapp.open": [{ phone: string; message: string }, { opened: boolean; url: string }];
}

export const STATEMENT_COMMAND_NAMES = [
  "statements.build",
  "statements.share",
  "reminders.overdueList",
  "reminders.prepare",
  "templates.list",
  "templates.save",
  "whatsapp.open",
] as const satisfies readonly (keyof IStatementCommands)[];
