import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ZodError, z } from "zod";
import { CoreError } from "@shopos/core";
import { toFailure } from "../../src/main/ipc/handlers";
import {
  buildHandlersFixture,
  saveOneBill,
  type IHandlersFixture,
} from "../helpers/handlersFixture";

const makeTempFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), "shopos-handlers-"));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("item and stock commands", () => {
  async function createItemThroughHandler(fixture: IHandlersFixture) {
    const created = await fixture.handlers["items.create"]({
      name: "PVC Pipe",
      unit: "pcs",
      pricePaise: 12000,
      openingQtyMilli: 10000,
    });
    if (!created.ok) throw new Error(created.message);
    return created.data.item;
  }

  it("updates an item's price", async () => {
    const fixture = buildHandlersFixture();
    const pipe = await createItemThroughHandler(fixture);
    const result = await fixture.handlers["items.update"]({ id: pipe.id, pricePaise: 13500 });
    expect(result).toMatchObject({ ok: true, data: { item: { id: pipe.id, pricePaise: 13500 } } });
  });

  it("answers NOT_FOUND when updating an item that does not exist", async () => {
    const { handlers } = buildHandlersFixture();
    expect(await handlers["items.update"]({ id: "missing", pricePaise: 100 })).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
  });

  it("adjusts stock and returns the item with the new movement", async () => {
    const fixture = buildHandlersFixture();
    const pipe = await createItemThroughHandler(fixture);
    const result = await fixture.handlers["stock.adjust"]({
      itemId: pipe.id,
      mode: "add",
      quantityMilli: 5000,
      note: "delivery",
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        item: { stockMilli: 15000 },
        movement: { reason: "adjustment", quantityMilli: 5000 },
      },
    });
  });

  it("refuses a stock adjustment without a note", async () => {
    const fixture = buildHandlersFixture();
    const pipe = await createItemThroughHandler(fixture);
    const result = await fixture.handlers["stock.adjust"]({
      itemId: pipe.id,
      mode: "add",
      quantityMilli: 1000,
      note: "",
    });
    expect(result).toMatchObject({ ok: false, code: "NOTE_REQUIRED" });
  });
});

describe("draft commands", () => {
  it("saves a draft and loads it back", async () => {
    const { handlers } = buildHandlersFixture();
    const draftPayload = { lines: [{ name: "Pipe" }] };
    expect(await handlers["bills.draft.save"]({ payload: draftPayload })).toEqual({
      ok: true,
      data: {},
    });
    expect(await handlers["bills.draft.load"]({})).toEqual({
      ok: true,
      data: { payload: draftPayload },
    });
  });

  it("loads null when no draft was saved", async () => {
    const { handlers } = buildHandlersFixture();
    expect(await handlers["bills.draft.load"]({})).toEqual({ ok: true, data: { payload: null } });
  });
});

describe("bill commands", () => {
  it("returns a saved bill with its lines", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);
    const result = await fixture.handlers["bills.get"]({ id: billId });
    expect(result).toMatchObject({
      ok: true,
      data: { bill: { id: billId }, lines: [{ lineNo: 1 }] },
    });
  });

  it("answers NOT_FOUND for a bill that does not exist", async () => {
    const { handlers } = buildHandlersFixture();
    expect(await handlers["bills.get"]({ id: "missing" })).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
  });

  it("lists the saved bills with the total (their order is tested on the repository)", async () => {
    const fixture = buildHandlersFixture();
    const firstBillId = await saveOneBill(fixture);
    const secondBillId = await saveOneBill(fixture, "Cable");

    const result = await fixture.handlers["bills.list"]({ limit: 10, offset: 0 });

    expect(result).toMatchObject({ ok: true, data: { total: 2 } });
    const listedIds = result.ok ? result.data.bills.map((listedBill) => listedBill.id) : [];
    expect(listedIds.sort()).toEqual([firstBillId, secondBillId].sort());
  });

  it("finds a bill by part of its number and by status", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);

    const byNumber = await fixture.handlers["bills.list"]({
      number: "000001",
      limit: 10,
      offset: 0,
    });
    const cancelledOnly = await fixture.handlers["bills.list"]({
      status: "cancelled",
      limit: 10,
      offset: 0,
    });

    expect(byNumber).toMatchObject({ ok: true, data: { total: 1, bills: [{ id: billId }] } });
    expect(cancelledOnly).toEqual({ ok: true, data: { bills: [], total: 0 } });
  });

  it.each(["yesterday", "2026-02-29"])("refuses a bill list date of %s", async (from) => {
    const { handlers } = buildHandlersFixture();

    const result = await handlers["bills.list"]({ from, limit: 10, offset: 0 });

    expect(result).toMatchObject({ ok: false, code: "INVALID_FIELD" });
  });

  it("cancels a bill: it comes back Cancelled, stays in the list and the stock returns", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);

    const cancelled = await fixture.handlers["bills.cancel"]({ id: billId, reason: "Wrong item" });

    expect(cancelled).toMatchObject({
      ok: true,
      data: { bill: { id: billId, status: "cancelled", cancelReason: "Wrong item" } },
    });
    const cancelledList = await fixture.handlers["bills.list"]({
      status: "cancelled",
      limit: 10,
      offset: 0,
    });
    expect(cancelledList).toMatchObject({ ok: true, data: { total: 1, bills: [{ id: billId }] } });
    const items = await fixture.handlers["items.list"]({ limit: 10, offset: 0 });
    expect(items).toMatchObject({ ok: true, data: { items: [{ stockMilli: 10000 }] } });
  });

  it("answers REASON_REQUIRED, ALREADY_CANCELLED and NOT_FOUND with their codes", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);

    const withoutReason = await fixture.handlers["bills.cancel"]({ id: billId, reason: "  " });
    await fixture.handlers["bills.cancel"]({ id: billId, reason: "Wrong item" });
    const secondCancel = await fixture.handlers["bills.cancel"]({ id: billId, reason: "Again" });
    const unknownBill = await fixture.handlers["bills.cancel"]({ id: "missing", reason: "Any" });

    expect(withoutReason).toMatchObject({ ok: false, code: "REASON_REQUIRED" });
    expect(secondCancel).toMatchObject({ ok: false, code: "ALREADY_CANCELLED" });
    expect(unknownBill).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  it("refuses a cancel request with a reason over 200 characters", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);

    const result = await fixture.handlers["bills.cancel"]({ id: billId, reason: "r".repeat(201) });

    expect(result).toMatchObject({ ok: false, code: "INVALID_FIELD" });
  });

  it("prints a bill and reports that it printed", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);
    expect(await fixture.handlers["bills.print"]({ id: billId, target: "receipt" })).toEqual({
      ok: true,
      data: { printed: true },
    });
  });

  it("exports a PDF to the chosen path", async () => {
    const fixture = buildHandlersFixture();
    const billId = await saveOneBill(fixture);
    const filePath = path.join(makeTempFolder(), "bill.pdf");
    const result = await fixture.handlers["bills.exportPdf"]({
      id: billId,
      target: "a4",
      filePath,
    });
    expect(result).toEqual({ ok: true, data: { filePath } });
    expect(fs.readFileSync(filePath, "utf8")).toBe("%PDF-fake");
  });
});

describe("settings commands", () => {
  it("gets the default profile and saves a changed one", async () => {
    const { handlers } = buildHandlersFixture();
    const current = await handlers["settings.get"]({});
    if (!current.ok) throw new Error(current.message);
    const updated = await handlers["settings.update"]({
      ...current.data,
      name: "Prabhat Hardware",
    });
    expect(updated).toMatchObject({ ok: true, data: { name: "Prabhat Hardware" } });
  });
});

describe("backup commands", () => {
  async function chooseBackupFolder(fixture: IHandlersFixture): Promise<string> {
    const folder = makeTempFolder();
    const current = await fixture.handlers["settings.get"]({});
    if (!current.ok) throw new Error(current.message);
    await fixture.handlers["settings.update"]({ ...current.data, backupFolder: folder });
    return folder;
  }

  it("reports no successful backup yet on a fresh shop", async () => {
    const { handlers } = buildHandlersFixture();
    expect(await handlers["backup.status"]({})).toMatchObject({
      ok: true,
      data: { lastOkAt: null },
    });
  });

  it("runs a backup into the chosen folder", async () => {
    const fixture = buildHandlersFixture();
    const folder = await chooseBackupFolder(fixture);
    const result = await fixture.handlers["backup.run"]({});
    if (!result.ok) throw new Error(result.message);
    expect(path.dirname(result.data.path)).toBe(folder);
    expect(fs.existsSync(result.data.path)).toBe(true);
  });

  it("schedules a restore from a valid backup file", async () => {
    const fixture = buildHandlersFixture();
    await chooseBackupFolder(fixture);
    const backup = await fixture.handlers["backup.run"]({});
    if (!backup.ok) throw new Error(backup.message);
    const preview = await fixture.handlers["backup.planRestore"]({ filePath: backup.data.path });
    if (!preview.ok) throw new Error(preview.message);
    const result = await fixture.handlers["backup.restore"]({
      filePath: backup.data.path,
      confirmedPreview: preview.data,
    });
    expect(result).toMatchObject({ ok: true, data: { restored: true } });
    expect(fixture.shellCalls.restoredFiles).toEqual([backup.data.path]);
  });

  it("refuses a file that is not a backup and schedules nothing", async () => {
    const fixture = buildHandlersFixture();
    const notABackup = path.join(makeTempFolder(), "notes.sqlite");
    fs.writeFileSync(notABackup, "not a database");
    const result = await fixture.handlers["backup.restore"]({
      filePath: notABackup,
      confirmedPreview: { nextBillNo: "C1/26-27/000002" },
    });
    expect(result).toMatchObject({ ok: false, code: "INVALID_BACKUP" });
    expect(fixture.shellCalls.restoredFiles).toEqual([]);
  });
});

describe("system dialogs", () => {
  it("returns the folder the owner picked, or null when cancelled", async () => {
    const picked = buildHandlersFixture({ pickedFolder: "/Volumes/Backup" });
    expect(await picked.handlers["system.pickFolder"]({})).toEqual({
      ok: true,
      data: { path: "/Volumes/Backup" },
    });
    const cancelled = buildHandlersFixture();
    expect(await cancelled.handlers["system.pickFolder"]({})).toEqual({
      ok: true,
      data: { path: null },
    });
  });

  it("returns the backup file the owner picked", async () => {
    const { handlers } = buildHandlersFixture({ pickedBackupFile: "/Volumes/Backup/a.sqlite" });
    expect(await handlers["system.pickBackupFile"]({})).toEqual({
      ok: true,
      data: { path: "/Volumes/Backup/a.sqlite" },
    });
  });

  it("passes the default file name to the save dialog", async () => {
    const fixture = buildHandlersFixture({ pickedPdfPath: "/tmp/C1-000123.pdf" });
    const result = await fixture.handlers["system.pickPdfPath"]({ defaultName: "C1-000123.pdf" });
    expect(result).toEqual({ ok: true, data: { path: "/tmp/C1-000123.pdf" } });
    expect(fixture.shellCalls.pickedPdfNames).toEqual(["C1-000123.pdf"]);
  });
});

describe("toFailure", () => {
  it("keeps the code, message and details of a CoreError", () => {
    const failure = toFailure(new CoreError("DUPLICATE_NAME", "Name exists", [{ id: "x" }]));
    expect(failure).toEqual({
      ok: false,
      code: "DUPLICATE_NAME",
      message: "Name exists",
      details: [{ id: "x" }],
    });
  });

  it("joins the messages of a validation error as INVALID_FIELD, with the first issue's path", () => {
    const parseFailure = z
      .object({ name: z.string().min(1, "Name is required") })
      .safeParse({ name: "" });
    const zodError = parseFailure.error as ZodError;
    expect(toFailure(zodError)).toEqual({
      ok: false,
      code: "INVALID_FIELD",
      message: "Name is required",
      details: { path: "name" },
    });
  });

  it("hides an unexpected error behind a safe INTERNAL message and logs it", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = toFailure(new Error("database exploded: secret detail"));
    expect(failure.code).toBe("INTERNAL");
    expect(failure.message).not.toContain("secret detail");
    expect(logError).toHaveBeenCalledOnce();
  });
});
