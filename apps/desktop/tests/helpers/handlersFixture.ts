import { CommandFixture } from "../helpers/commandFixture";
import {
  createHandlers,
  type Handlers,
  type IServices,
  type IShell,
} from "../../src/main/ipc/handlers";
import { BackupService } from "../../src/main/services/BackupService";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { ItemListService } from "../../src/main/services/itemList";
import { BarcodeService } from "../../src/main/services/barcode";
import { DataIssueService } from "../../src/main/services/dataIssues";
import { DuplicateService } from "../../src/main/services/duplicates";
import { MergeService } from "../../src/main/services/merge";
import { VariantCodesService } from "../../src/main/services/variantCodes";
import { TintService } from "../../src/main/services/tinting";
import { ImportService } from "../../src/main/services/import";
import { ItemHistoryService } from "../../src/main/services/history";
import { LabelService } from "../../src/main/services/labels";
import { SearchService } from "../../src/main/services/search";
import { CatalogueService } from "../../src/main/services/catalogue";
import { FamilyService } from "../../src/main/services/families";
import { PrintService, type IHtmlRenderer } from "../../src/main/services/PrintService";
import type { IRestoreNumberingPlan } from "../../src/main/services/RestoreNumbering";
import { SettingsService } from "../../src/main/services/SettingsService";
import { BillRepository } from "../../src/main/repositories/BillRepository";
import { SettingsRepository } from "../../src/main/repositories/SettingsRepository";
import { createTestDb, type ITestDb } from "./testDb";

export interface IShellCalls {
  pickedPdfNames: string[];
  restoredFiles: string[];
  /** The bill-number plan the command gave the shell for each scheduled restore. */
  restoredPlans: (IRestoreNumberingPlan | undefined)[];
}

export interface IHandlersFixture {
  handlers: Handlers;
  services: IServices;
  testDb: ITestDb;
  shellCalls: IShellCalls;
}

export interface IFixtureOptions {
  htmlRenderer?: IHtmlRenderer;
  pickedFolder?: string | null;
  pickedBackupFile?: string | null;
  pickedPdfPath?: string | null;
  pickedImportFile?: string | null;
}

const FAKE_PDF_BYTES = Buffer.from("%PDF-fake");

/** Real services on an in-memory database, with the Electron-only shell replaced by a recording fake. */
export function buildHandlersFixture(options: IFixtureOptions = {}): IHandlersFixture {
  const testDb = createTestDb();
  const shellCalls: IShellCalls = { pickedPdfNames: [], restoredFiles: [], restoredPlans: [] };
  const htmlRenderer: IHtmlRenderer = options.htmlRenderer ?? {
    print: async () => ({ success: true }),
    toPdf: async () => FAKE_PDF_BYTES,
  };
  const search = new SearchService(testDb.db, testDb.ctx);
  const services: IServices = {
    guard: new CommandFixture(testDb.db, testDb.ctx),
    inventory: new InventoryService(testDb.db, testDb.ctx),
    itemList: new ItemListService(testDb.db, testDb.ctx, search),
    search,
    catalogue: new CatalogueService(testDb.db, testDb.ctx),
    families: new FamilyService(testDb.db, testDb.ctx, search),
    barcodes: new BarcodeService(testDb.db, testDb.ctx),
    dataIssues: new DataIssueService(testDb.db, testDb.ctx),
    duplicates: new DuplicateService(testDb.db, testDb.ctx),
    merges: new MergeService(testDb.db, testDb.ctx, search),
    variantCodes: new VariantCodesService(testDb.db, testDb.ctx, search),
    tints: new TintService(testDb.db, testDb.ctx),
    imports: new ImportService(testDb.db, testDb.ctx, { search }),
    history: new ItemHistoryService(testDb.db, testDb.ctx),
    labels: new LabelService(testDb.db, testDb.ctx, htmlRenderer),
    billing: new BillingService(testDb.db, testDb.ctx),
    settings: new SettingsService(testDb.db, testDb.ctx),
    print: new PrintService(
      new BillRepository(testDb.db, testDb.ctx),
      new SettingsRepository(testDb.db, testDb.ctx),
      htmlRenderer,
    ),
    backup: new BackupService(testDb.sqlite, testDb.db, testDb.ctx),
  };
  const shell: IShell = {
    pickFolder: async () => options.pickedFolder ?? null,
    pickBackupFile: async () => options.pickedBackupFile ?? null,
    pickImportFile: async () => options.pickedImportFile ?? null,
    pickPdfPath: async (defaultName) => {
      shellCalls.pickedPdfNames.push(defaultName);
      return options.pickedPdfPath ?? null;
    },
    scheduleRestore: (filePath, numbering) => {
      shellCalls.restoredFiles.push(filePath);
      shellCalls.restoredPlans.push(numbering);
    },
  };
  return { handlers: createHandlers(services, shell), services, testDb, shellCalls };
}

const A_UNIT_PRICE_PAISE = 12000;

/** Creates an item and saves one bill for it through the handlers; returns the saved bill id. */
export async function saveOneBill(
  fixture: IHandlersFixture,
  itemName = "PVC Pipe",
): Promise<string> {
  const created = await fixture.handlers["items.create"]({
    name: itemName,
    unit: "pcs",
    pricePaise: A_UNIT_PRICE_PAISE,
    openingQtyMilli: 10000,
  });
  if (!created.ok) throw new Error(created.message);
  const saved = await fixture.handlers["bills.save"]({
    clientBillId: crypto.randomUUID(),
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [
      {
        itemId: created.data.item.id,
        quantityMilli: 2000,
        ratePaise: A_UNIT_PRICE_PAISE,
        lineDiscountPaise: 0,
      },
    ],
  });
  if (!saved.ok) throw new Error(saved.message);
  return saved.data.bill.id;
}
