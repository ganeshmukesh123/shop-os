import { advancedBillingHandlers } from "./advancedBillingHandlers";
import { khataHandlers } from "./khataHandlers";
import { reportHandlers } from "./reportHandlers";
import { cashHandlers } from "./cashHandlers";
import { auditHandlers } from "./auditHandlers";
import { approvalHandlers } from "./approvalHandlers";
import { roleHandlers } from "./roleHandlers";
import { userHandlers } from "./userHandlers";
import { sessionHandlers } from "./sessionHandlers";
import { guardHandlers, type CommandGuard } from "./guard";
import {
  billsCancelInput,
  billsExportPdfInput,
  billsGetInput,
  billsListInput,
  billsPrintInput,
  billsSaveInput,
  draftSaveInput,
  itemsCreateInput,
  itemsListInput,
  itemsUpdateInput,
  settingsSetThemeInput,
  stockAdjustInput,
  type ICommandMap,
  type IFamilyCommandMap,
  type IItemListCommandMap,
  type IMergeCommandMap,
  type ITintCommandMap,
  type IImportLabelCommandMap,
  type CommandName,
  type IAdvancedBillingCommands,
  type Result,
} from "@shopos/core";
import type { BackupService } from "../services/BackupService";
import type { BillingService } from "../services/BillingService";
import type { CatalogueService } from "../services/catalogue";
import type { FamilyService } from "../services/families";
import type { InventoryService } from "../services/InventoryService";
import type { ItemListService } from "../services/itemList";
import {
  salesCountsRefreshedAfter,
  searchRefreshedAfter,
  type SearchService,
} from "../services/search";
import type { PrintService } from "../services/PrintService";
import type { IRestoreNumberingPlan } from "../services/RestoreNumbering";
import type { SettingsService } from "../services/SettingsService";
import { cmd, none } from "./command";
import { createFamilyHandlers } from "./familyHandlers";
import { createItemListHandlers } from "./itemListHandlers";
import { createMergeHandlers } from "./mergeHandlers";
import { createTintHandlers } from "./tintHandlers";
import { createImportLabelHandlers } from "./importLabelHandlers";
import type { ImportService } from "../services/import";
import type { ItemHistoryService } from "../services/history";
import type { LabelService } from "../services/labels";
import type { TintService } from "../services/tinting";
import type { BarcodeService } from "../services/barcode";
import type { DataIssueService } from "../services/dataIssues";
import type { DuplicateService } from "../services/duplicates";
import type { MergeService } from "../services/merge";
import type { VariantCodesService } from "../services/variantCodes";
import { createSystemHandlers, type SystemCommandName } from "./systemHandlers";

// Kept here so callers that import toFailure from handlers still work.
export { toFailure } from "./command";

export interface IServices {
  guard: CommandGuard;
  inventory: InventoryService;
  /** Spec 021: the Items screen's tiles and paged rows */
  itemList: ItemListService;
  /** The in-memory item search (spec 002 research D4), kept current by the item commands. */
  search: SearchService;
  /** Spec 002 US1: categories, brands and units; families and their variants */
  catalogue: CatalogueService;
  /** Spec 002 US2: barcode lookup, likely duplicates, merges */
  barcodes: BarcodeService;
  dataIssues: DataIssueService;
  duplicates: DuplicateService;
  merges: MergeService;
  variantCodes: VariantCodesService;
  /** Spec 002 US3: shades, formulas, tint charges */
  tints: TintService;
  /** Spec 002 US4: item and shade import, labels */
  imports: ImportService;
  /** Spec 002 T095: an item's stock history */
  history: ItemHistoryService;
  labels: LabelService;
  families: FamilyService;
  billing: BillingService;
  settings: SettingsService;
  print: PrintService;
  backup: BackupService;
}

/** Things only the Electron shell can do (dialogs, restart). Injected so handlers stay testable. */
export interface IShell {
  pickFolder(): Promise<string | null>;
  pickBackupFile(): Promise<string | null>;
  pickPdfPath(defaultName: string): Promise<string | null>;
  /** An item or shade file to import (.csv, .xlsx or .xls) */
  pickImportFile(): Promise<string | null>;
  /** Close the database, put the backup in place and relaunch. */
  scheduleRestore(filePath: string, numbering?: IRestoreNumberingPlan): void;
  /** Open a validated https://wa.me/ link via OS handler (spec 004 research D7). */
  openWhatsApp?(url: string): Promise<boolean>;
}

export type Handlers = {
  [K in CommandName]: (input: unknown) => Promise<Result<ICommandMap[K][1]>>;
};

type ItemCommandName = "items.list" | "items.create" | "items.update" | "stock.adjust";
type ThemeCommandName = "settings.getTheme" | "settings.setTheme";
type BillCommandName = Exclude<
  CommandName,
  | `users.${string}`
  | `roles.${string}`
  | `approvals.${string}`
  | `audit.${string}`
  | `cash.${string}`
  | "dayClose.summary"
  | `reports.${string}`
  | `parties.${string}`
  | `ledger.${string}`
  | `payments.${string}`
  | `statements.${string}`
  | `reminders.${string}`
  | `templates.${string}`
  | "whatsapp.open"
  | "import.parties.preview"
  | "import.parties.commit"
  | `session.${string}`
  | ItemCommandName
  | SystemCommandName
  | ThemeCommandName
  | keyof IFamilyCommandMap
  | keyof IItemListCommandMap
  | keyof IMergeCommandMap
  | keyof ITintCommandMap
  | keyof IImportLabelCommandMap
  | keyof IAdvancedBillingCommands
>;

function currentControlActor(services: IServices) {
  const userId = services.guard.session.current().user?.id;
  if (!userId) return undefined;
  return {
    userId,
    approvals: services.guard.approvals,
    audit: services.guard.audit,
    cash: services.guard.cash,
  };
}

function createItemHandlers(services: IServices): Pick<Handlers, ItemCommandName> {
  return {
    "items.list": cmd<"items.list">(itemsListInput, (commandInput) =>
      services.inventory.listItems(commandInput),
    ),
    "items.create": cmd<"items.create">(itemsCreateInput, (commandInput) =>
      searchRefreshedAfter(
        services.inventory.createItem(commandInput, currentControlActor(services)),
        services.search,
      ),
    ),
    "items.update": cmd<"items.update">(itemsUpdateInput, (commandInput) =>
      searchRefreshedAfter(
        services.inventory.updateItem(commandInput, currentControlActor(services)),
        services.search,
      ),
    ),
    "stock.adjust": cmd<"stock.adjust">(stockAdjustInput, (commandInput) =>
      services.inventory.adjustStock(commandInput, currentControlActor(services)),
    ),
  };
}

function createBillHandlers(services: IServices): Pick<Handlers, BillCommandName> {
  return {
    "bills.draft.save": cmd<"bills.draft.save">(
      draftSaveInput,
      (commandInput: { payload: unknown }) => {
        services.billing.saveDraft(commandInput.payload);
        return {};
      },
    ),
    "bills.draft.load": cmd<"bills.draft.load">(none(), () => ({
      payload: services.billing.loadDraft(),
    })),
    "bills.save": cmd<"bills.save">(billsSaveInput, (commandInput) => {
      const actor = currentControlActor(services);
      return salesCountsRefreshedAfter(
        services.search,
        services.billing.saveBill(commandInput, new Date(), actor?.userId ?? null, actor),
      );
    }),
    "bills.list": cmd<"bills.list">(billsListInput, (commandInput) =>
      services.billing.listBills(commandInput),
    ),
    "bills.get": cmd<"bills.get">(billsGetInput, (commandInput: { id: string }) =>
      services.billing.getBill(commandInput.id),
    ),
    "bills.cancel": cmd<"bills.cancel">(billsCancelInput, (commandInput) =>
      salesCountsRefreshedAfter(
        services.search,
        services.billing.cancelBill(commandInput, new Date(), currentControlActor(services)),
      ),
    ),
    "bills.gaps": cmd<"bills.gaps">(none(), () => ({ gaps: services.billing.listNumberGaps() })),
    "bills.print": cmd<"bills.print">(
      billsPrintInput,
      (commandInput: { id: string; target: "receipt" | "a4" | "a5" }) =>
        services.print.print(commandInput.id, commandInput.target),
    ),
    "bills.exportPdf": cmd<"bills.exportPdf">(
      billsExportPdfInput,
      (commandInput: { id: string; target: "receipt" | "a4" | "a5"; filePath: string }) =>
        services.print.exportPdf(commandInput.id, commandInput.target, commandInput.filePath),
    ),
  };
}

/** One handler per command in contracts/ipc-commands.md. */
export function createHandlers(services: IServices, shell: IShell): Handlers {
  return guardHandlers(services.guard, {
    ...userHandlers(services.guard.userAdmin),
    ...roleHandlers(services.guard.userAdmin),
    ...approvalHandlers(services.guard.approvals),
    ...auditHandlers(services.guard),
    ...cashHandlers(services.guard),
    ...reportHandlers(services.guard),
    ...khataHandlers(services.guard, shell),
    ...advancedBillingHandlers(services.guard),
    ...sessionHandlers(services.guard),
    ...createItemHandlers(services),
    ...createBillHandlers(services),
    ...createSystemHandlers(services, shell),
    ...createFamilyHandlers(services),
    ...createItemListHandlers(services),
    ...createMergeHandlers(services),
    ...createTintHandlers(services),
    ...createImportLabelHandlers(services, shell),
    // The screen's theme choice, kept in the database (spec 018 T035).
    "settings.getTheme": cmd<"settings.getTheme">(none(), () => services.settings.getTheme()),
    "settings.setTheme": cmd<"settings.setTheme">(settingsSetThemeInput, (commandInput) =>
      services.settings.setTheme(commandInput),
    ),
  });
}
