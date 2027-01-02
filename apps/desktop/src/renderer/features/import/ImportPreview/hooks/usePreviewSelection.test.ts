import { act, renderHook } from "@testing-library/react";
import type { IImportPreviewRow } from "@shopos/core";
import { installFakeShopos } from "../../../../../../tests/helpers/fakeShopos";
import { usePreviewSelection } from "./usePreviewSelection";

function buildMixedRows(): IImportPreviewRow[] {
  return [
    ...Array.from({ length: 48 }, (_unused, index): IImportPreviewRow => ({
      key: `item:${index + 2}`,
      rowNumber: index + 2,
      label: `Ready ${index + 1}`,
      result: "new",
      isSelectable: true,
      startsTicked: true,
    })),
    {
      key: "item:50",
      rowNumber: 50,
      label: "Already In Shop",
      result: "unchanged",
      isSelectable: false,
      startsTicked: false,
    },
    {
      key: "item:51",
      rowNumber: 51,
      label: "Page One Dup",
      result: "possible_duplicate",
      isSelectable: true,
      startsTicked: false,
    },
    {
      key: "item:52",
      rowNumber: 52,
      label: "Page Two Dup",
      result: "possible_duplicate",
      isSelectable: true,
      startsTicked: false,
    },
  ];
}

describe("usePreviewSelection (spec 020 US6)", () => {
  it("fetches all pages in default mode with mixed defaults and excludes unticked duplicates", async () => {
    const allRows = buildMixedRows();
    installFakeShopos({
      "import.preview.rows": ({ offset, limit }) => ({
        rows: allRows.slice(offset, offset + limit),
        total: allRows.length,
      }),
    });

    const { result } = renderHook(() =>
      usePreviewSelection({
        previewId: "preview-mixed-hook",
        firstRows: allRows.slice(0, 50),
        rowsTotal: allRows.length,
        selectableCount: 50,
        defaultSelectedCount: 48,
      }),
    );

    expect(result.current.tickedCount).toBe(48);

    // Toggling an unchanged row is ignored; unticking row 2 reduces count to 47
    act(() => {
      result.current.toggleRow(allRows[48]!);
      result.current.toggleRow(allRows[0]!);
    });
    expect(result.current.tickedCount).toBe(47);

    // Navigating to short page 2 preserves count and resolves exact excludeKeys across all pages
    await act(async () => {
      await result.current.goToOffset(50);
    });
    expect(result.current.tickedCount).toBe(47);

    const excluded = await result.current.resolveExcludeKeys();
    expect(excluded).toEqual(["item:2", "item:51", "item:52"]);
  });

  it("fetches all pages in clear-all mode and excludes every selectable row except ticked ones", async () => {
    const allRows = buildMixedRows();
    installFakeShopos({
      "import.preview.rows": ({ offset, limit }) => ({
        rows: allRows.slice(offset, offset + limit),
        total: allRows.length,
      }),
    });

    const { result } = renderHook(() =>
      usePreviewSelection({
        previewId: "preview-clear-hook",
        firstRows: allRows.slice(0, 50),
        rowsTotal: allRows.length,
        selectableCount: 50,
        defaultSelectedCount: 48,
      }),
    );

    act(() => {
      result.current.clearAll();
      result.current.toggleRow(allRows[0]!);
    });
    expect(result.current.tickedCount).toBe(1);

    const excluded = await result.current.resolveExcludeKeys();
    expect(excluded).toHaveLength(49);
    expect(excluded).not.toContain("item:2");
    expect(excluded).not.toContain("item:50");
  });

  it("returns empty exclusions and ignores paging when no preview is active", async () => {
    const { result } = renderHook(() => usePreviewSelection({ previewId: null }));

    expect(result.current.hasTable).toBe(false);
    expect(result.current.tickedCount).toBe(0);
    expect(await result.current.resolveExcludeKeys()).toEqual([]);
    await act(async () => {
      await result.current.goToOffset(50);
    });
    expect(result.current.pageOffset).toBe(0);
  });

  it("derives counts from firstRows when exact totals are omitted on a single-page preview", async () => {
    const rows: IImportPreviewRow[] = [
      {
        key: "item:2",
        rowNumber: 2,
        label: "Pipe",
        result: "new",
        isSelectable: true,
        startsTicked: true,
      },
      {
        key: "item:3",
        rowNumber: 3,
        label: "Dup",
        result: "possible_duplicate",
        isSelectable: true,
        startsTicked: false,
      },
    ];
    const { result } = renderHook(() =>
      usePreviewSelection({ previewId: "preview-fallback", firstRows: rows, rowsTotal: 2 }),
    );

    expect(result.current.tickedCount).toBe(1);
    expect(await result.current.resolveExcludeKeys()).toEqual(["item:3"]);
  });
});
