import { expect, test } from "@playwright/test";
import { launch } from "./launch";
import { ACCESS_IDS as ids } from "../../src/renderer/features/control/constants";
import { SIDE_MENU_TEST_IDS as menu } from "../../src/renderer/app/SideMenu/constants";

test("setup, lock, unlock, recover once, restart and sign in with the new PIN", async () => {
  const { app, page, dataDir } = await launch(undefined, false);
  const field = (key: keyof typeof ids) => page.getByTestId(ids[key]);
  try {
    await expect(page.getByTestId(menu.nav)).toHaveCount(0);
    await field("name").fill("Shop owner");
    await field("pin").fill("0412");
    await field("confirm").fill("0412");
    await field("submit").click();
    const recoveryCode = await field("code").innerText();
    await field("saved").click();
    await field("account").waitFor();
    await field("pin").fill("0412");
    await field("submit").click();
    await field("lock").click();
    await expect(page.getByTestId(menu.nav)).not.toBeVisible();
    await field("pin").fill("1234");
    await field("submit").click();
    await expect(field("error")).toBeVisible();
    await field("pin").fill("0412");
    await field("submit").click();
    await field("exit").click();
    await field("forgot").click();
    await field("recovery").fill(recoveryCode);
    await field("pin").fill("7777");
    await field("confirm").fill("7777");
    await field("submit").click();
    await expect(field("code")).toBeVisible();
    expect(await field("code").innerText()).not.toBe(recoveryCode);
    await field("saved").click();
    await field("forgot").click();
    await field("recovery").fill(recoveryCode);
    await field("pin").fill("9999");
    await field("confirm").fill("9999");
    await field("submit").click();
    await expect(field("error")).toBeVisible();
  } finally {
    await app.close();
  }
  const reopened = await launch(dataDir, false);
  try {
    await reopened.page.getByTestId(ids.account).waitFor();
    await reopened.page.getByTestId(ids.pin).fill("7777");
    await reopened.page.getByTestId(ids.submit).click();
    await expect(reopened.page.getByTestId(menu.nav)).toBeVisible();
  } finally {
    await reopened.app.close();
  }
});
