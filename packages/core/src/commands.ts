import {
  ADVANCED_BILLING_COMMAND_NAMES,
  type IAdvancedBillingCommands,
} from "./billing/advancedBillingCommands";
import { PARTY_IMPORT_COMMAND_NAMES, type IPartyImportCommands } from "./khata/partyImportCommands";
import { STATEMENT_COMMAND_NAMES, type IStatementCommands } from "./khata/statementCommands";
import { PAYMENT_COMMAND_NAMES, type IPaymentCommands } from "./khata/paymentCommands";
import {
  LEDGER_COMMAND_NAMES,
  PARTY_COMMAND_NAMES,
  type ILedgerCommands,
  type IPartyCommands,
} from "./khata/partyCommands";
import { REPORT_NAMES, type IReportCommands } from "./control/reportCommands";
import { CASH_NAMES, type ICashCommands } from "./control/cashCommands";
import { AUDIT_NAMES, type IAuditCommands } from "./control/auditCommands";
import { APPROVAL_NAMES, type IApprovalCommands } from "./control/approvalCommands";
import { ROLE_NAMES, type IRoleCommands } from "./control/roleCommands";
import { USER_NAMES, type IUserCommands } from "./control/userCommands";
import { SESSION_NAMES, type ISessionCommands } from "./control/sessionCommands";
import { FAMILY_COMMAND_NAMES, type IFamilyCommandMap } from "./catalogue/familyCommandMap";
import { ITEM_LIST_COMMAND_NAMES, type IItemListCommandMap } from "./catalogue/itemListCommands";
import { MERGE_COMMAND_NAMES, type IMergeCommandMap } from "./catalogue/mergeCommandMap";
import { TINT_COMMAND_NAMES, type ITintCommandMap } from "./tinting/tintCommandMap";
import {
  IMPORT_LABEL_COMMAND_NAMES,
  type IImportLabelCommandMap,
} from "./import/importLabelCommandMap";
import type { ClockWarning } from "./clockCheck";
import type { IRecordedNumberGap } from "./numberGap";
import type {
  IBill,
  BackupPlanRestoreInput,
  BackupRestoreInput,
  IBackupStatus,
  IBillLine,
  IBackupRestoreResult,
  IRestorePreview,
  BillsCancelInput,
  BillsListInput,
  BillsSaveInput,
  IItem,
  ItemsCreateInput,
  ItemsListInput,
  ItemsUpdateInput,
  PrintTarget,
  Result,
  SettingsClockCheckInput,
  IShopProfile,
  StockAdjustInput,
  IStockMovement,
} from "./types";
import type { SavedTheme, SettingsSetThemeInput } from "./theme";

/** Renderer to main-process commands (specs/001-shop-os-mvp/contracts/ipc-commands.md): name -> [input, data]. */
export interface ICommandMap
  extends
    ISessionCommands,
    IUserCommands,
    IRoleCommands,
    IApprovalCommands,
    IAuditCommands,
    ICashCommands,
    IReportCommands,
    IPartyCommands,
    ILedgerCommands,
    IPaymentCommands,
    IStatementCommands,
    IPartyImportCommands,
    IAdvancedBillingCommands,
    IFamilyCommandMap,
    IItemListCommandMap,
    IMergeCommandMap,
    ITintCommandMap,
    IImportLabelCommandMap {
  "items.list": [ItemsListInput, { items: IItem[]; total: number }];
  "items.create": [ItemsCreateInput, { item: IItem }];
  "items.update": [ItemsUpdateInput, { item: IItem }];
  "stock.adjust": [StockAdjustInput, { item: IItem; movement: IStockMovement | null }];
  "bills.draft.save": [{ payload: unknown }, Record<string, never>];
  "bills.draft.load": [Record<string, never>, { payload: unknown | null }];
  "bills.save": [BillsSaveInput, { bill: IBill; lines: IBillLine[]; negativeStockItems: IItem[] }];
  "bills.list": [BillsListInput, { bills: IBill[]; total: number }];
  "bills.get": [{ id: string }, { bill: IBill; lines: IBillLine[] }];
  "bills.cancel": [BillsCancelInput, { bill: IBill }];
  /** Read only: the bill numbers a restore lost, newest record first (FR-013b). */
  "bills.gaps": [Record<string, never>, { gaps: IRecordedNumberGap[] }];
  "bills.print": [{ id: string; target: PrintTarget }, { printed: boolean }];
  "bills.exportPdf": [{ id: string; target: PrintTarget; filePath: string }, { filePath: string }];
  "settings.get": [Record<string, never>, IShopProfile];
  "settings.update": [IShopProfile, IShopProfile];
  /** Warnings only, never an error: the device zone differs from the shop's, or the clock went back. */
  "settings.clockCheck": [SettingsClockCheckInput, { warnings: ClockWarning[] }];
  /** The screen's theme, kept in the database so a new page origin cannot lose it (spec 018 T035). */
  "settings.getTheme": [Record<string, never>, SavedTheme];
  "settings.setTheme": [SettingsSetThemeInput, { theme: SettingsSetThemeInput["theme"] }];
  "backup.run": [Record<string, never>, { path: string; finishedAt: string }];
  "backup.status": [Record<string, never>, IBackupStatus];
  /** Read only: what a restore of this file would do to the bill numbers (FR-013b). */
  "backup.planRestore": [BackupPlanRestoreInput, IRestorePreview];
  "backup.restore": [BackupRestoreInput, IBackupRestoreResult];
  /** Native file dialogs live in the main process; the renderer only receives the chosen path. */
  "system.pickFolder": [Record<string, never>, { path: string | null }];
  "system.pickBackupFile": [Record<string, never>, { path: string | null }];
  "system.pickPdfPath": [{ defaultName: string }, { path: string | null }];
}

export type CommandName = keyof ICommandMap;

export const COMMAND_NAMES = [
  ...SESSION_NAMES,
  ...USER_NAMES,
  ...ROLE_NAMES,
  ...APPROVAL_NAMES,
  ...AUDIT_NAMES,
  ...CASH_NAMES,
  ...REPORT_NAMES,
  ...PARTY_COMMAND_NAMES,
  ...LEDGER_COMMAND_NAMES,
  ...PAYMENT_COMMAND_NAMES,
  ...STATEMENT_COMMAND_NAMES,
  ...PARTY_IMPORT_COMMAND_NAMES,
  ...ADVANCED_BILLING_COMMAND_NAMES,
  "items.list",
  "items.create",
  "items.update",
  "stock.adjust",
  "bills.draft.save",
  "bills.draft.load",
  "bills.save",
  "bills.list",
  "bills.get",
  "bills.cancel",
  "bills.gaps",
  "bills.print",
  "bills.exportPdf",
  "settings.get",
  "settings.update",
  "settings.clockCheck",
  "settings.getTheme",
  "settings.setTheme",
  "backup.run",
  "backup.status",
  "backup.planRestore",
  "backup.restore",
  "system.pickFolder",
  "system.pickBackupFile",
  "system.pickPdfPath",
  ...FAMILY_COMMAND_NAMES,
  ...ITEM_LIST_COMMAND_NAMES,
  ...MERGE_COMMAND_NAMES,
  ...TINT_COMMAND_NAMES,
  ...IMPORT_LABEL_COMMAND_NAMES,
] as const satisfies readonly CommandName[];

export type ShopOsApi = {
  [K in CommandName]: (input: ICommandMap[K][0]) => Promise<Result<ICommandMap[K][1]>>;
};
