import { AuditService } from "../services/audit/AuditService";
import { scheduleAudit } from "../services/audit/scheduleAudit";
import { scheduleLedgerVerify } from "../services/ledger/scheduleLedgerVerify";
import { CommandGuard } from "../ipc/guard";
import fs from "node:fs";
import path from "node:path";
import type { App, BrowserWindow, Dialog, Session } from "electron";
import { CoreError } from "@shopos/core";
import { migrateConnection } from "../db/connection";
import { ensureSeed } from "../db/seed";
import {
  backupBeforeMigrating,
  needsPreMigrationBackup,
  openCheckedSqlite,
} from "../db/startupSafety";
import { registerIpc } from "../ipc";
import type { IServices } from "../ipc/handlers";
import { BillRepository } from "../repositories/BillRepository";
import { SettingsRepository } from "../repositories/SettingsRepository";
import { BackupService } from "../services/BackupService";
import { BillingService } from "../services/BillingService";
import { electronRenderer } from "../services/electronRenderer";
import { InventoryService } from "../services/InventoryService";
import { ItemListService } from "../services/itemList";
import { CatalogueService } from "../services/catalogue";
import { FamilyService } from "../services/families";
import { BarcodeService } from "../services/barcode";
import { DataIssueService } from "../services/dataIssues";
import { DuplicateService } from "../services/duplicates";
import { MergeService } from "../services/merge";
import { VariantCodesService } from "../services/variantCodes";
import { TintService } from "../services/tinting";
import { ImportService } from "../services/import";
import { ItemHistoryService } from "../services/history";
import { LabelService } from "../services/labels";
import { rebuildItemSalesStats } from "../repositories/SalesStatRepository";
import { SearchService } from "../services/search";
import { PrintService } from "../services/PrintService";
import { SettingsService } from "../services/SettingsService";
import { validPin } from "@shopos/core";
import {
  TEST_PINS_FOLDER,
  TEST_PINS_DATABASE_FILE_NAME,
  BACKUP_EVERY_MILLISECONDS,
  listTrustedPageUrls,
  type IAppConfig,
} from "./appConfig";
import { createAppState, type IAppState } from "./appState";
import { seedDemoShop } from "./demoData";
import { registerQuitHooks, startBackupTimer } from "./backupLifecycle";
import { createMainWindow, type CreateBrowserWindow } from "./mainWindow";
import {
  createMicrophoneArm,
  installPermissionPolicy,
  type IMicrophoneArm,
  type IPermissionSession,
} from "./permissionPolicy/permissionPolicy";
import { installSecurityHeaders } from "./securityHeaders";
import { createShell } from "./shell";
import { offerRestoreForDamagedDatabase } from "./startupRecovery";

/** Copies taken just before a migration, kept beside the database (not in the owner's backup folder). */
export const PRE_MIGRATION_FOLDER_NAME = "pre-migration-backups";

export interface IStartAppDependencies {
  app: Pick<App, "whenReady" | "on" | "quit" | "relaunch" | "exit">;
  dialog: Pick<Dialog, "showOpenDialog" | "showSaveDialog" | "showErrorBox">;
  /** Read only after the app is ready: Electron has no default session before that. */
  getDefaultSession: () => Pick<Session, "webRequest"> & IPermissionSession;
  createBrowserWindow: CreateBrowserWindow;
  getAllWindows: () => readonly unknown[];
  getFocusedWindow: () => BrowserWindow | undefined;
  onResume?: (listener: () => void) => () => void;
}

function buildServices(
  state: IAppState,
  testPins: boolean,
  dataDir: string,
  microphoneArm: IMicrophoneArm,
): IServices {
  const { db, sqlite } = state.connection!;
  const context = state.context!;
  state.backup = new BackupService(sqlite, db, context);
  // Built here, at start, from the database (spec 002 research D4); family writes refresh it
  // Sales older than 90 days drop out of the ranking at each start (spec 002 T048)
  rebuildItemSalesStats(db, context);
  const search = new SearchService(db, context);
  return {
    guard: new CommandGuard(db, context, testPins, {
      dataDir,
      microphoneArm,
      htmlRenderer: electronRenderer,
    }),
    inventory: new InventoryService(db, context),
    itemList: new ItemListService(db, context, search),
    search,
    catalogue: new CatalogueService(db, context),
    families: new FamilyService(db, context, search),
    barcodes: new BarcodeService(db, context),
    dataIssues: new DataIssueService(db, context),
    duplicates: new DuplicateService(db, context),
    merges: new MergeService(db, context, search),
    variantCodes: new VariantCodesService(db, context, search),
    tints: new TintService(db, context),
    imports: new ImportService(db, context, { search }),
    history: new ItemHistoryService(db, context),
    labels: new LabelService(db, context, electronRenderer),
    billing: new BillingService(db, context),
    settings: new SettingsService(db, context),
    print: new PrintService(
      new BillRepository(db, context),
      new SettingsRepository(db, context),
      electronRenderer,
    ),
    backup: state.backup,
  };
}

function checkDisposablePath(config: IAppConfig, dataFolder: string) {
  if (
    config.testPins &&
    (!import.meta.env.DEV ||
      !config.isDev ||
      config.seedsDemoData ||
      path.basename(dataFolder) !== TEST_PINS_FOLDER ||
      path.basename(config.databasePath) !== TEST_PINS_DATABASE_FILE_NAME)
  )
    throw new Error("Disposable shop requires its own development database.");
}
function checkDisposableAccounts(sqlite: ReturnType<typeof openCheckedSqlite>) {
  try {
    if (!sqlite.prepare("select 1 from sqlite_master where name='app_user'").get()) return;
    const pins = sqlite.prepare("select pin_hash from app_user").pluck().all();
    if (!pins.every((pin) => typeof pin === "string" && validPin(pin)))
      throw new Error("Cannot open a regular shop in disposable mode.");
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
/** Integrity check, then a backup if a migration is pending on real data, then migrate and seed (task T091). */
async function openShopDatabase(state: IAppState, config: IAppConfig, now: Date): Promise<void> {
  const dataFolder = path.dirname(config.databasePath);
  checkDisposablePath(config, dataFolder);
  fs.mkdirSync(dataFolder, { recursive: true });
  const sqlite = openCheckedSqlite(config.databasePath);
  if (import.meta.env.DEV && config.testPins) checkDisposableAccounts(sqlite);
  const needsBackup = !config.testPins && needsPreMigrationBackup(sqlite, config.migrationsFolder);
  if (needsBackup) {
    await backupBeforeMigrating(sqlite, path.join(dataFolder, PRE_MIGRATION_FOLDER_NAME), now);
  }
  state.connection = migrateConnection(sqlite, config.migrationsFolder);
  state.context = ensureSeed(state.connection.db);
  // Before the services are built, so the search index and sales ranking include the demo data
  if (config.seedsDemoData) {
    seedDemoShop(state.connection.db, state.context, now);
  }
}

async function handleStartFailure(
  dependencies: IStartAppDependencies,
  config: IAppConfig,
  caughtError: unknown,
): Promise<void> {
  const message = caughtError instanceof Error ? caughtError.message : String(caughtError);
  const isDamagedDatabase =
    caughtError instanceof CoreError && caughtError.code === "DATABASE_CORRUPT";
  if (isDamagedDatabase && !config.testPins) {
    await offerRestoreForDamagedDatabase(dependencies, config.databasePath, message);
    return;
  }
  dependencies.dialog.showErrorBox("Shop OS could not start", message);
  dependencies.app.exit(1);
}

/** Opens the database, wires the commands, shows the window, and keeps backing up. Resolves once started. */
export function startApp(
  dependencies: IStartAppDependencies,
  config: IAppConfig,
  now: () => Date = () => new Date(),
): Promise<void> {
  const { app } = dependencies;
  const state = createAppState();
  registerQuitHooks(app, state, config.testPins);
  return app
    .whenReady()
    .then(async () => {
      await openShopDatabase(state, config, now());
      const trustedUrls = listTrustedPageUrls(config);
      const microphoneArm = createMicrophoneArm();
      const services = buildServices(
        state,
        config.isDev && config.testPins === true,
        path.dirname(config.databasePath),
        microphoneArm,
      );
      const audit = new AuditService(state.connection!.db, state.context!);
      state.stopAudit = scheduleAudit((stopped) => audit.verify(stopped));
      const ledgerScheduler = scheduleLedgerVerify({
        verify: () => services.guard.ledger.verify(),
        getTimeZone: () => services.settings.get().timeZone,
        onResume: dependencies.onResume,
      });
      state.stopLedgerVerify = () => ledgerScheduler.stop();
      services.settings.setOnTimeZoneChanged(() => ledgerScheduler.rescheduleForTimeZoneChange());
      const defaultSession = dependencies.getDefaultSession();
      installSecurityHeaders(defaultSession, config.isDev);
      installPermissionPolicy(defaultSession, { trustedUrls, microphoneArm });
      registerIpc(
        services,
        createShell({
          ...dependencies,
          state,
          databasePath: config.databasePath,
          migrationsFolder: config.migrationsFolder,
        }),
        trustedUrls,
      );
      createMainWindow(dependencies.createBrowserWindow, config);
      if (!config.testPins) startBackupTimer(state, BACKUP_EVERY_MILLISECONDS);
      app.on("activate", () => {
        if (dependencies.getAllWindows().length === 0) {
          createMainWindow(dependencies.createBrowserWindow, config);
        }
      });
    })
    .catch((caughtError: unknown) => handleStartFailure(dependencies, config, caughtError));
}
