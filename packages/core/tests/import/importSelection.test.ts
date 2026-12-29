import { CoreError } from "../../src/errors";
import {
  resolveImportSelection,
  type IImportSelectableRow,
} from "../../src/import/importSelection";

/** Spec 020 T006 (research D9, FR-012 to FR-016): import commit row selection by excludeKeys. */
interface ITestRow extends IImportSelectableRow {
  label: string;
}

const SAMPLE_ROWS: readonly ITestRow[] = [
  { key: "row-1", label: "Apex Ultima 4L", isSelectable: true, startsTicked: true },
  { key: "row-2", label: "Royale Matt 1L", isSelectable: true, startsTicked: true },
  { key: "row-3", label: "Possible dup item", isSelectable: true, startsTicked: false },
  { key: "row-4", label: "Already in shop", isSelectable: false, startsTicked: false },
];

describe("resolveImportSelection (spec 020 T006)", () => {
  it("returns all selectable rows when excludeKeys is omitted or empty", () => {
    expect(resolveImportSelection(SAMPLE_ROWS).map((row) => row.key)).toEqual([
      "row-1",
      "row-2",
      "row-3",
    ]);
    expect(resolveImportSelection(SAMPLE_ROWS, []).map((row) => row.key)).toEqual([
      "row-1",
      "row-2",
      "row-3",
    ]);
  });

  it("omits excluded keys while preserving original row order", () => {
    const selected = resolveImportSelection(SAMPLE_ROWS, ["row-2", "row-3"]);

    expect(selected.map((row) => row.key)).toEqual(["row-1"]);
  });

  it("tolerates duplicate entries in excludeKeys when every key is valid", () => {
    const selected = resolveImportSelection(SAMPLE_ROWS, ["row-3", "row-3"]);

    expect(selected.map((row) => row.key)).toEqual(["row-1", "row-2"]);
  });

  it("refuses an unknown key in excludeKeys with INVALID_SELECTION", () => {
    expect(() => resolveImportSelection(SAMPLE_ROWS, ["row-999"])).toThrow(CoreError);
    try {
      resolveImportSelection(SAMPLE_ROWS, ["row-999"]);
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_SELECTION");
    }
  });

  it("refuses excluding a non-selectable row key with INVALID_SELECTION", () => {
    expect(() => resolveImportSelection(SAMPLE_ROWS, ["row-4"])).toThrow(CoreError);
    try {
      resolveImportSelection(SAMPLE_ROWS, ["row-4"]);
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_SELECTION");
    }
  });

  it("refuses an empty final selection with NOTHING_SELECTED", () => {
    expect(() => resolveImportSelection(SAMPLE_ROWS, ["row-1", "row-2", "row-3"])).toThrow(
      CoreError,
    );
    try {
      resolveImportSelection(SAMPLE_ROWS, ["row-1", "row-2", "row-3"]);
    } catch (error) {
      expect((error as CoreError).code).toBe("NOTHING_SELECTED");
    }
  });

  it("refuses when there are no selectable rows at all with NOTHING_SELECTED", () => {
    const nonSelectableOnly: ITestRow[] = [
      { key: "row-4", label: "Already in shop", isSelectable: false, startsTicked: false },
    ];

    expect(() => resolveImportSelection(nonSelectableOnly)).toThrow(CoreError);
    try {
      resolveImportSelection(nonSelectableOnly);
    } catch (error) {
      expect((error as CoreError).code).toBe("NOTHING_SELECTED");
    }
  });
});
