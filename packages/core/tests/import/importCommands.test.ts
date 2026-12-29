import { importCommitInput, importPreviewRowsInput } from "../../src/import/importCommands";

/** Spec 020 T012: Zod input contracts for selectable import preview and commit. */
describe("Spec 020 import preview & selection command schemas (T012)", () => {
  it("validates import.preview.rows input and caps limit at 200", () => {
    expect(importPreviewRowsInput.parse({ previewId: "prev-1", offset: 0, limit: 50 })).toEqual({
      previewId: "prev-1",
      offset: 0,
      limit: 50,
    });
    expect(
      importPreviewRowsInput.safeParse({ previewId: "prev-1", offset: 0, limit: 201 }).success,
    ).toBe(false);
    expect(
      importPreviewRowsInput.safeParse({ previewId: "prev-1", offset: -1, limit: 10 }).success,
    ).toBe(false);
  });

  it("accepts optional excludeKeys on importCommitInput", () => {
    expect(
      importCommitInput.parse({
        previewId: "prev-1",
        excludeErrorRows: true,
        excludeKeys: ["row-2", "row-5"],
      }),
    ).toEqual({
      previewId: "prev-1",
      excludeErrorRows: true,
      excludeKeys: ["row-2", "row-5"],
    });
    expect(importCommitInput.safeParse({ previewId: "prev-1", excludeKeys: [""] }).success).toBe(
      false,
    );
  });
});
