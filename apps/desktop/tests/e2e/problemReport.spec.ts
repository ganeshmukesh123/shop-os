import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { PROBLEM_REPORT_TEST_IDS as REPORT_IDS } from "../../src/renderer/features/control/ProblemReport/constants";
import { SETTINGS_SCREEN_TEST_IDS as SETTINGS_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { launch } from "./launch";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

/**
 * Feature 005 Quickstart 5 (T051):
 * Send a text report, photo report, and voice note from two screens (bill and items) using a fake
 * media stream; verify the microphone is denied before arming and all three reports are listed
 * with screen, user, and time.
 */
test("problem reports capture text, photo, and voice note with mic gated by permission policy", async () => {
  const { app, page, dataDir } = await launch(undefined, true, [
    "--use-fake-device-for-media-stream",
  ]);
  const photoFixture = path.join(dataDir, "counter-issue.png");
  fs.writeFileSync(photoFixture, TINY_PNG);

  try {
    // Before opening the report dialog / arming the mic, getUserMedia must be denied by 018 policy.
    const micDeniedBeforeArming = await page.evaluate(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        return false;
      } catch {
        return true;
      }
    });
    expect(micDeniedBeforeArming).toBe(true);

    // 1. From New bill screen: send a text report.
    await page.getByTestId(REPORT_IDS.openButton).click();
    await expect(page.getByTestId(REPORT_IDS.dialog)).toBeVisible();
    await page.getByTestId(REPORT_IDS.textInput).fill("Discount row alignment off on bill screen");
    await page.getByTestId(REPORT_IDS.submitButton).click();
    await expect(page.getByTestId(REPORT_IDS.dialog)).toBeHidden();

    // 2. From New bill screen: send a photo report.
    await page.getByTestId(REPORT_IDS.openButton).click();
    await page.getByTestId(REPORT_IDS.photoInput).setInputFiles(photoFixture);
    await expect(page.getByTestId(REPORT_IDS.photoBadge)).toBeVisible();
    await page.getByTestId(REPORT_IDS.submitButton).click();
    await expect(page.getByTestId(REPORT_IDS.dialog)).toBeHidden();

    // 3. Switch to Items screen and send a voice note using the fake audio stream.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();
    await page.getByTestId(REPORT_IDS.openButton).click();
    await page.getByTestId(REPORT_IDS.recordButton).click();
    await expect(page.getByTestId(REPORT_IDS.stopButton)).toBeVisible();
    await page.waitForTimeout(350);
    await page.getByTestId(REPORT_IDS.stopButton).click();
    await expect(page.getByTestId(REPORT_IDS.voiceBadge)).toBeVisible();
    await page.getByTestId(REPORT_IDS.submitButton).click();
    await expect(page.getByTestId(REPORT_IDS.dialog)).toBeHidden();

    // 4. Open Settings -> Problem Reports and verify all three entries.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_IDS.reportsTab).click();
    await expect(page.getByTestId(REPORT_IDS.listTable)).toBeVisible();

    const rows = page.getByTestId(REPORT_IDS.row);
    await expect(rows).toHaveCount(3);
    const tableText = await page.getByTestId(REPORT_IDS.listTable).textContent();
    expect(tableText).toContain("bill");
    expect(tableText).toContain("items");
    expect(tableText).toContain("Test owner");
    expect(tableText).toContain("Discount row alignment off on bill screen");
    expect(tableText).toContain("Photo");
    expect(tableText).toContain("Voice");
  } finally {
    await app.close();
  }
});
