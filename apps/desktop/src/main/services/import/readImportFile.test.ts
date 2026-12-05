import { CoreError } from "@shopos/core";
import { MAX_IMPORT_FILE_BYTES } from "./constants";
import { readImportFile } from "./readImportFile";

/**
 * Spec 002 T076 (FR-011, research OI-8): a file over the size limit is refused before it is
 * parsed, so a huge sheet cannot hold the counter while it is read.
 */
const failureOf = (action: () => unknown) => {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError)
      return { code: caughtError.code, message: caughtError.message };
    throw caughtError;
  }
  return undefined;
};

describe("readImportFile (spec 002 T076)", () => {
  it("refuses a file over 10 MB with FILE_TOO_LARGE and a message saying the limit", () => {
    const tooLarge = new Uint8Array(MAX_IMPORT_FILE_BYTES + 1).fill(0x41);

    expect(failureOf(() => readImportFile("items.csv", () => tooLarge))).toEqual({
      code: "FILE_TOO_LARGE",
      message: "This file is over 10 MB. Split it into smaller files and import each one",
    });
  });

  it("reads a file under the limit", () => {
    const csv = new TextEncoder().encode("Family,Unit,Price\nElbow,pcs,45\n");

    expect(readImportFile("items.csv", () => csv)).toEqual([
      ["Family", "Unit", "Price"],
      ["Elbow", "pcs", "45"],
    ]);
  });
});
