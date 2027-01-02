import { execFileSync } from "node:child_process";
import { ACCESS_IDS } from "../../src/renderer/features/control/constants";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, type ElectronApplication, type Page } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/constants";
import { ITEM_FORM_TEST_IDS } from "../../src/renderer/features/inventory/ItemForm/constants";
import { ITEM_UNIT_FIELDS_TEST_IDS } from "../../src/renderer/features/inventory/ItemForm/components/ItemUnitFields/constants";

export interface ILaunched {
  app: ElectronApplication;
  page: Page;
  dataDir: string;
}

/**
 * Start the built app (run `pnpm build` first) against a throwaway data folder.
 * Set SHOPOS_E2E_EXECUTABLE to the packaged app's binary (see `pnpm test:e2e:packaged`, which uses the `package:e2e` flavour) to run the
 * same scenarios against the installer's output instead of `out/main/index.js`.
 */
export async function launch(
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-e2e-")),
  signIn = true,
  extraArgs: readonly string[] = [],
): Promise<ILaunched> {
  // CI on Linux may need Chromium's sandbox switched off (open item O1 in specs/017.../research.md);
  // off by default so local runs keep the real sandbox.
  const sandboxArguments = process.env.SHOPOS_E2E_NO_SANDBOX === "1" ? ["--no-sandbox"] : [];
  const packagedExecutable = process.env.SHOPOS_E2E_EXECUTABLE;
  const app = await electron.launch({
    executablePath: packagedExecutable,
    args: [
      ...sandboxArguments,
      ...extraArgs,
      ...(packagedExecutable ? [] : [path.resolve(__dirname, "../../out/main/index.js")]),
    ],
    env: {
      ...process.env,
      SHOPOS_USER_DATA: dataDir,
      SHOPOS_E2E_STUB_EXTERNAL: process.env.SHOPOS_E2E_STUB_EXTERNAL ?? "1",
    },
  });
  const page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  if (signIn) await openTestCounter(page);
  return { app, page, dataDir };
}

/**
 * Kill the app the way a power cut or crash would (exit code 1, no clean shutdown), and resolve only
 * once the process has really gone. `app.exit` returns as soon as the request is sent; reading the
 * database before the process ends fails with "database is locked" on slower machines (CI).
 */
export async function forceQuit(app: ElectronApplication): Promise<void> {
  const appProcess = app.process();
  const hasExited = appProcess.exitCode !== null || appProcess.signalCode !== null;
  if (hasExited) {
    return;
  }
  const exited = new Promise<void>((resolve) => appProcess.once("exit", () => resolve()));
  // The page disappears mid-call, so the evaluate itself may reject; the exit event is what counts.
  await app.evaluate(({ app: electronApp }) => electronApp.exit(1)).catch(() => {});
  await exited;
}

export async function addItem(
  page: Page,
  itemInput: { name: string; unit?: string; price: string; qty?: string },
) {
  await page
    .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
    .filter({ hasText: /^Items/ })
    .click();
  await page.getByTestId(ITEMS_SCREEN_TEST_IDS.addButton).click();
  await page.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput).fill(itemInput.name);
  if (itemInput.unit && itemInput.unit !== "pcs") {
    await page.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect).click();
    await page
      .getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitOption)
      .filter({ hasText: new RegExp(`^${itemInput.unit}$`) })
      .click();
  }
  await page.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput).fill(itemInput.price);
  if (itemInput.qty)
    await page.getByTestId(ITEM_FORM_TEST_IDS.openingQuantityInput).fill(itemInput.qty);
  await page.getByTestId(ITEM_FORM_TEST_IDS.saveButton).click();
}

async function openTestCounter(page: Page) {
  const field = (key: keyof typeof ACCESS_IDS) => page.getByTestId(ACCESS_IDS[key]);
  await field("name").or(field("account")).waitFor();
  if (await field("name").isVisible()) {
    await field("name").fill("Test owner");
    await field("pin").fill("1256");
    await field("confirm").fill("1256");
    await field("submit").click();
    await field("saved").click();
  }
  await field("account").waitFor();
  await field("pin").fill("1256");
  await field("submit").click();
  await field("lock").waitFor();
}

// The two legacy transaction scenarios require an explicitly authorised operator.
// Only update the disposable shop created by launch(), never the default profile.
export function grantTransaction(dataDir: string, permission: "bill.cancel" | "stock.adjust") {
  if (!path.basename(dataDir).startsWith("shopos-e2e-"))
    throw new Error("Expected a disposable shop");
  execFileSync("sqlite3", [
    "-cmd",
    ".timeout 5000",
    path.join(dataDir, "shopos.sqlite"),
    `update role_permission set mode='allow' where permission='${permission}' and role_id in (select id from app_role where code='owner')`,
  ]);
}
