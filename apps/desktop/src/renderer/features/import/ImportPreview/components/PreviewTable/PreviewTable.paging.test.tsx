import { act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CoreError, type IImportPreviewRow, type IItemImportPreview } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ImportPreview } from "../../ImportPreview";
import { IMPORT_ACTIONS_TEST_IDS } from "../ImportActions/constants";
import { IMPORT_SOURCE_TEST_IDS } from "../ImportSource/constants";
import { PREVIEW_TABLE_TEST_IDS as TEST_IDS } from "./constants";

function makeRows(prefix: string, count: number): IImportPreviewRow[] {
  return Array.from({ length: count }, (_unused, index) => ({
    key: `item:${index + 2}`,
    rowNumber: index + 2,
    label: `${prefix} ${index + 1}`,
    result: "new" as const,
    isSelectable: true,
    startsTicked: true,
  }));
}

function makePreview(previewId: string, rows: IImportPreviewRow[]): IItemImportPreview {
  return {
    previewId,
    rowsOk: rows.length,
    errors: [],
    duplicateGroups: [],
    missingUnits: [],
    alreadyInShop: [],
    rowsTotal: rows.length,
    selectableCount: rows.length,
    defaultSelectedCount: rows.length,
    firstRows: rows.slice(0, 50),
  };
}

interface IDeferred<TValue> {
  promise: Promise<TValue>;
  resolve: (value: TValue) => void;
}

function createDeferred<TValue>(): IDeferred<TValue> {
  let resolve!: (value: TValue) => void;
  const promise = new Promise<TValue>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}

describe("ImportPreview paging concurrency and error handling (spec 020 M5)", () => {
  it("ignores a delayed page response for file A after switching to file B", async () => {
    const fileARows = makeRows("FileA", 60);
    const fileBRows = makeRows("FileB", 60);
    let pickCount = 0;
    const delayedFileAPage = createDeferred<{ rows: IImportPreviewRow[]; total: number }>();

    installFakeShopos({
      "import.pickFile": () => {
        pickCount += 1;
        return { path: pickCount === 1 ? "/shop/a.csv" : "/shop/b.csv" };
      },
      "import.items.preview": ({ filePath }) =>
        filePath === "/shop/a.csv"
          ? makePreview("preview-a", fileARows)
          : makePreview("preview-b", fileBRows),
      "import.preview.rows": ({ previewId, offset, limit }) => {
        if (previewId === "preview-a") {
          return delayedFileAPage.promise;
        }
        return { rows: fileBRows.slice(offset, offset + limit), total: fileBRows.length };
      },
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    // Open File A and start loading its page 2 (remains in flight)
    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));

    // Switch to File B before File A's page 2 resolves
    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByText("FileB 1");

    // Now resolve the delayed page 2 from File A -> must NOT overwrite File B
    await act(async () => {
      delayedFileAPage.resolve({ rows: fileARows.slice(50, 60), total: fileARows.length });
      await delayedFileAPage.promise;
    });

    expect(screen.getByTestId(TEST_IDS.pageSummaryText).textContent).toContain("1–50 of 60");
    expect(screen.queryByText("FileA 51")).toBeNull();
    expect(screen.getByText("FileB 1")).toBeTruthy();
  });

  it("ignores an older page response that resolves after a newer page request", async () => {
    const rows = makeRows("Item", 120);
    const delayedBackToPageOne = createDeferred<{ rows: IImportPreviewRow[]; total: number }>();

    installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/three-pages.csv" }),
      "import.items.preview": () => makePreview("preview-three", rows),
      "import.preview.rows": ({ offset, limit }) => {
        if (offset === 0) {
          return delayedBackToPageOne.promise;
        }
        return { rows: rows.slice(offset, offset + limit), total: rows.length };
      },
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    // Go to page 2 (offset 50) first so both Previous and Next are enabled
    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    await screen.findByText("Item 51");

    // Request page 1 (delayed), then immediately request page 3 (resolves first)
    await userEvent.click(screen.getByTestId(TEST_IDS.prevPageButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    await screen.findByText("Item 101");

    // Now the older page 1 request resolves -> must NOT overwrite page 3
    await act(async () => {
      delayedBackToPageOne.resolve({ rows: rows.slice(0, 50), total: rows.length });
      await delayedBackToPageOne.promise;
    });

    expect(screen.getByTestId(TEST_IDS.pageSummaryText).textContent).toContain("101–120 of 120");
    expect(screen.getByText("Item 101")).toBeTruthy();
  });

  it("surfaces PREVIEW_EXPIRED on page fetch with an option to reopen the file", async () => {
    const rows = makeRows("ExpiredItem", 60);
    let pickCalls = 0;

    installFakeShopos({
      "import.pickFile": () => {
        pickCalls += 1;
        return { path: "/shop/expired.csv" };
      },
      "import.items.preview": () => makePreview(`preview-${pickCalls}`, rows),
      "import.preview.rows": ({ previewId, offset, limit }) => {
        if (previewId === "preview-1") {
          throw new CoreError("PREVIEW_EXPIRED", "This preview has expired. Open the file again");
        }
        return { rows: rows.slice(offset, offset + limit), total: rows.length };
      },
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);

    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));

    expect(await screen.findByTestId(TEST_IDS.pageErrorMessage)).toBeTruthy();
    expect(screen.getByTestId(TEST_IDS.pageErrorMessage).textContent).toContain(
      "This preview has expired",
    );
    expect(
      screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).hasAttribute("disabled"),
    ).toBe(true);

    // Clicking Choose file again reopens the file, clears the error, and restores paging
    await userEvent.click(screen.getByTestId(TEST_IDS.reopenFileButton));
    expect(pickCalls).toBe(2);
    expect(screen.queryByTestId(TEST_IDS.pageErrorMessage)).toBeNull();
    expect(
      screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).hasAttribute("disabled"),
    ).toBe(false);
  });

  it("ignores a delayed rejection from file A after switching to file B and handles non-expired errors", async () => {
    const fileARows = makeRows("FileA", 60);
    const fileBRows = makeRows("FileB", 60);
    let pickCount = 0;
    let rejectFileA!: (error: Error) => void;
    const failingFileAPage = new Promise<{ rows: IImportPreviewRow[]; total: number }>(
      (_resolve, reject) => {
        rejectFileA = reject;
      },
    );

    installFakeShopos({
      "import.pickFile": () => {
        pickCount += 1;
        return { path: pickCount === 1 ? "/shop/a.csv" : "/shop/b.csv" };
      },
      "import.items.preview": ({ filePath }) =>
        filePath === "/shop/a.csv"
          ? makePreview("preview-a", fileARows)
          : makePreview("preview-b", fileBRows),
      "import.preview.rows": ({ previewId }) => {
        if (previewId === "preview-a") {
          return failingFileAPage;
        }
        throw new CoreError("INTERNAL", "Temporary read failure");
      },
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));

    // Switch to File B, then reject File A's in-flight request -> ignored
    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByText("FileB 1");
    await act(async () => {
      rejectFileA(new CoreError("PREVIEW_EXPIRED", "Expired A"));
      await failingFileAPage.catch(() => undefined);
    });
    expect(screen.queryByTestId(TEST_IDS.pageErrorMessage)).toBeNull();

    // Non-expired page error on File B shows message without a reopen button
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    expect((await screen.findByTestId(TEST_IDS.pageErrorMessage)).textContent).toContain(
      "Temporary read failure",
    );
    expect(screen.queryByTestId(TEST_IDS.reopenFileButton)).toBeNull();
  });

  it("offers reopen action on PREVIEW_EXPIRED commit error and omits it on other commit errors", async () => {
    const rows = makeRows("Changed", 3);
    let pickCalls = 0;

    installFakeShopos({
      "import.pickFile": () => {
        pickCalls += 1;
        return { path: "/shop/changed.csv" };
      },
      "import.items.preview": () => makePreview(`preview-commit-${pickCalls}`, rows),
      "import.items.commit": ({ previewId }) => {
        if (previewId === "preview-commit-1") {
          throw new CoreError("PREVIEW_EXPIRED", "The file changed since this preview.");
        }
        throw new CoreError("INTERNAL", "Disk full");
      },
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.root);

    await userEvent.click(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton));
    expect((await screen.findByTestId(IMPORT_ACTIONS_TEST_IDS.errorMessage)).textContent).toContain(
      "The file changed",
    );
    await userEvent.click(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.reopenFileButton));
    expect(pickCalls).toBe(2);
    expect(screen.queryByTestId(IMPORT_ACTIONS_TEST_IDS.errorMessage)).toBeNull();

    // Non-expired commit error shows message without reopen button
    await userEvent.click(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton));
    expect((await screen.findByTestId(IMPORT_ACTIONS_TEST_IDS.errorMessage)).textContent).toContain(
      "Disk full",
    );
    expect(screen.queryByTestId(IMPORT_ACTIONS_TEST_IDS.reopenFileButton)).toBeNull();
  });
});
