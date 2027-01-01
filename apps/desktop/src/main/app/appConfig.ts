import path from "node:path";
import { pathToFileURL } from "node:url";
import type { App } from "electron";

export const BACKUP_EVERY_MILLISECONDS = 15 * 60 * 1000;
export const TEST_PINS_FOLDER = "test-pins";
export const TEST_PINS_DATABASE_FILE_NAME = "shopos-test-pins.sqlite";
const DATABASE_FILE_NAME = "shopos.sqlite";
const DEV_DATABASE_FILE_NAME = "shopos-dev.sqlite";
/** `pnpm dev:demo` keeps the demo shop apart from your own dev data. */
const DEMO_DATABASE_FILE_NAME = "shopos-demo.sqlite";

export type IEnvironment = Record<string, string | undefined>;

export interface IAppConfig {
  /** True only when running from the dev server, never in a packaged app. */
  isDev: boolean;
  testPins?: boolean;
  /** Dev only: fill an empty database with the demo shop at start (SHOPOS_DEMO_DATA=1). */
  seedsDemoData: boolean;
  rendererUrl: string | undefined;
  databasePath: string;
  migrationsFolder: string;
  preloadPath: string;
  rendererHtmlPath: string;
}

export interface IAppLocations {
  /** Where Electron unpacks resources in a packaged app. */
  resourcesPath: string;
  /** The folder the main bundle runs from. */
  baseDirectory: string;
}

/** Tests point the app at a throwaway data folder. Must run before the database path is read. */
export function applyUserDataOverride(app: Pick<App, "setPath">, environment: IEnvironment): void {
  const userDataOverride = environment["SHOPOS_USER_DATA"];
  if (userDataOverride) app.setPath("userData", userDataOverride);
}

export function readAppConfig(
  app: Pick<App, "isPackaged" | "getPath">,
  environment: IEnvironment,
  locations: IAppLocations,
): IAppConfig {
  const rendererUrl = environment["ELECTRON_RENDERER_URL"];
  const isDev = !app.isPackaged && !!rendererUrl;
  const seedsDemoData = isDev && environment["SHOPOS_DEMO_DATA"] === "1";
  const testPins =
    import.meta.env.DEV && isDev && !seedsDemoData && environment["SHOPOS_TEST_PINS"] === "1";
  // A throwaway database in dev, so development never touches real shop data.
  const devDatabaseFileName = seedsDemoData ? DEMO_DATABASE_FILE_NAME : DEV_DATABASE_FILE_NAME;
  const databaseFileName = isDev ? devDatabaseFileName : DATABASE_FILE_NAME;
  return {
    isDev,
    seedsDemoData,
    testPins,
    rendererUrl,
    databasePath: path.join(
      app.getPath("userData"),
      testPins ? path.join(TEST_PINS_FOLDER, TEST_PINS_DATABASE_FILE_NAME) : databaseFileName,
    ),
    migrationsFolder: app.isPackaged
      ? path.join(locations.resourcesPath, "drizzle")
      : path.resolve(locations.baseDirectory, "../../drizzle"),
    preloadPath: path.join(locations.baseDirectory, "../preload/index.js"),
    rendererHtmlPath: path.join(locations.baseDirectory, "../renderer/index.html"),
  };
}

/** The only pages allowed to send commands: the app's own page, or the dev server while developing. */
export function listTrustedPageUrls(
  config: Pick<IAppConfig, "isDev" | "rendererUrl" | "rendererHtmlPath">,
): string[] {
  const isDevServerTrusted = config.isDev && config.rendererUrl !== undefined;
  return isDevServerTrusted
    ? [config.rendererUrl as string]
    : [pathToFileURL(config.rendererHtmlPath).href];
}
