import userEvent from "@testing-library/user-event";
import type { IImportPreviewRow, IItemImportPreview, ImportCommitInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ImportPreview } from "../../ImportPreview";
import { IMPORT_ACTIONS_TEST_IDS } from "../ImportActions/constants";
import { IMPORT_SOURCE_TEST_IDS } from "../ImportSource/constants";
import { PREVIEW_TABLE_TEST_IDS as TEST_IDS } from "./constants";

/** Spec 020 T047 (US6): selectable import preview table, status chips, whole-file bulk controls, excludeKeys. */
const ROWS: IImportPreviewRow[] = [
  {
    key: "item:2",
    rowNumber: 2,
    label: "Apex Ultima 4 L",
    result: "new",
    isSelectable: true,
    startsTicked: true,
  },
  {
    key: "item:3",
    rowNumber: 3,
    label: "Royale Matt 1 L",
    result: "new",
    isSelectable: true,
    startsTicked: true,
  },
  {
    key: "item:4",
    rowNumber: 4,
    label: "Brass Valve Copy",
    result: "possible_duplicate",
    isSelectable: true,
    startsTicked: false,
  },
  {
    key: "item:5",
    rowNumber: 5,
    label: "Already In Shop",
    result: "unchanged",
    isSelectable: false,
    startsTicked: false,
  },
];

const PREVIEW_WITH_ROWS: IItemImportPreview = {
  previewId: "preview-sel-1",
  rowsOk: 4,
  errors: [],
  duplicateGroups: [],
  missingUnits: [],
  alreadyInShop: [5],
  rowsTotal: 4,
  selectableCount: 3,
  defaultSelectedCount: 2,
  firstRows: ROWS,
};

describe("ImportPreview selectable PreviewTable (spec 020 US6 T047)", () => {
  it("defaults Ready ticked, Possible duplicate unticked, Skipped disabled, and commits exact excludeKeys", async () => {
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/items.csv" }),
      "import.items.preview": () => PREVIEW_WITH_ROWS,
      "import.items.commit": () => ({ familiesCreated: 2, variantsCreated: 2 }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.root);

    const checkboxes = screen.getAllByTestId(TEST_IDS.rowCheckbox);
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes[0]?.getAttribute("data-state")).toBe("checked");
    expect(checkboxes[1]?.getAttribute("data-state")).toBe("checked");
    expect(checkboxes[2]?.getAttribute("data-state")).toBe("unchecked");
    expect(checkboxes[3]?.hasAttribute("disabled")).toBe(true);

    const confirmButton = screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton);
    expect(confirmButton.textContent).toBe("Save 2 selected");

    // Untick row 2, tick possible duplicate row 4 -> still 2 selected, excluding only item:2
    await userEvent.click(checkboxes[0]!);
    await userEvent.click(checkboxes[2]!);
    expect(confirmButton.textContent).toBe("Save 2 selected");

    await userEvent.click(confirmButton);
    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-sel-1", excludeKeys: ["item:2"] });
  });

  it("supports Clear all (disabling Save at 0) and Select all (sending empty excludeKeys)", async () => {
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/items.csv" }),
      "import.items.preview": () => PREVIEW_WITH_ROWS,
      "import.items.commit": () => ({ familiesCreated: 3, variantsCreated: 3 }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.root);

    const confirmButton = screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton);
    await userEvent.click(screen.getByTestId(TEST_IDS.clearAllButton));
    expect(confirmButton.textContent).toBe("Save 0 selected");
    expect(confirmButton.hasAttribute("disabled")).toBe(true);

    await userEvent.click(screen.getByTestId(TEST_IDS.selectAllButton));
    expect(confirmButton.textContent).toBe("Save 3 selected");
    expect(confirmButton.hasAttribute("disabled")).toBe(false);

    await userEvent.click(confirmButton);
    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-sel-1", excludeKeys: [] });
  });

  it("pages through >50 rows via import.preview.rows and commits whole-file selection", async () => {
    const pageOne = Array.from({ length: 50 }, (_unused, index): IImportPreviewRow => ({
      key: `item:${index + 2}`,
      rowNumber: index + 2,
      label: `Item ${index + 1}`,
      result: "new",
      isSelectable: true,
      startsTicked: true,
    }));
    const pageTwo: IImportPreviewRow[] = [
      {
        key: "item:52",
        rowNumber: 52,
        label: "Item 51",
        result: "possible_duplicate",
        isSelectable: true,
        startsTicked: false,
      },
    ];
    const allRows = [...pageOne, ...pageTwo];
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/large.csv" }),
      "import.items.preview": () => ({
        ...PREVIEW_WITH_ROWS,
        previewId: "preview-large",
        rowsOk: 51,
        rowsTotal: 51,
        selectableCount: 51,
        defaultSelectedCount: 50,
        firstRows: pageOne,
      }),
      "import.preview.rows": ({ offset, limit }) => ({
        rows: allRows.slice(offset, offset + limit),
        total: allRows.length,
      }),
      "import.items.commit": () => ({ familiesCreated: 50, variantsCreated: 50 }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);
    await userEvent.click(screen.getByTestId(TEST_IDS.clearAllButton));
    expect(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).textContent).toBe(
      "Save 0 selected",
    );
    await userEvent.click(screen.getByTestId(TEST_IDS.selectAllButton));
    expect(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).textContent).toBe(
      "Save 51 selected",
    );
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    expect(screen.getByTestId(TEST_IDS.pageSummaryText).textContent).toContain("51–51 of 51");
    await userEvent.click(screen.getAllByTestId(TEST_IDS.rowCheckbox)[0]!);
    await userEvent.click(screen.getByTestId(TEST_IDS.prevPageButton));
    expect(screen.getByTestId(TEST_IDS.pageSummaryText).textContent).toContain("1–50 of 51");

    await userEvent.click(screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton));
    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-large", excludeKeys: ["item:52"] });
  });

  it("keeps exact selected count across a short last page when unticking on page 1 and visiting page 2", async () => {
    const allRows = Array.from({ length: 51 }, (_unused, index): IImportPreviewRow => ({
      key: `item:${index + 2}`,
      rowNumber: index + 2,
      label: `New Item ${index + 1}`,
      result: "new",
      isSelectable: true,
      startsTicked: true,
    }));
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/fifty-one.csv" }),
      "import.items.preview": () => ({
        ...PREVIEW_WITH_ROWS,
        previewId: "preview-51",
        rowsOk: 51,
        rowsTotal: 51,
        selectableCount: 51,
        defaultSelectedCount: 51,
        firstRows: allRows.slice(0, 50),
      }),
      "import.preview.rows": ({ offset, limit }) => ({
        rows: allRows.slice(offset, offset + limit),
        total: allRows.length,
      }),
      "import.items.commit": () => ({ familiesCreated: 49, variantsCreated: 49 }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);

    const confirmButton = screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton);
    expect(confirmButton.textContent).toBe("Save 51 selected");

    // Untick two rows on page 1, then visit the 1-row page 2
    const pageOneBoxes = screen.getAllByTestId(TEST_IDS.rowCheckbox);
    await userEvent.click(pageOneBoxes[0]!);
    await userEvent.click(pageOneBoxes[1]!);
    expect(confirmButton.textContent).toBe("Save 49 selected");

    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    expect(screen.getByTestId(TEST_IDS.pageSummaryText).textContent).toContain("51–51 of 51");
    expect(confirmButton.textContent).toBe("Save 49 selected");
    expect(confirmButton.hasAttribute("disabled")).toBe(false);

    // Commit from page 2 sends the exact two excluded keys from page 1
    await userEvent.click(confirmButton);
    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-51", excludeKeys: ["item:2", "item:3"] });
  });

  it("tracks mixed defaults and relative overrides across pages without double counting", async () => {
    const allRows: IImportPreviewRow[] = [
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
        label: "Already Present",
        result: "unchanged",
        isSelectable: false,
        startsTicked: false,
      },
      {
        key: "item:51",
        rowNumber: 51,
        label: "Page One Duplicate",
        result: "possible_duplicate",
        isSelectable: true,
        startsTicked: false,
      },
      {
        key: "item:52",
        rowNumber: 52,
        label: "Page Two Duplicate",
        result: "possible_duplicate",
        isSelectable: true,
        startsTicked: false,
      },
    ];
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/mixed.csv" }),
      "import.items.preview": () => ({
        ...PREVIEW_WITH_ROWS,
        previewId: "preview-mixed",
        rowsOk: 51,
        rowsTotal: 51,
        selectableCount: 50,
        defaultSelectedCount: 48,
        firstRows: allRows.slice(0, 50),
      }),
      "import.preview.rows": ({ offset, limit }) => ({
        rows: allRows.slice(offset, offset + limit),
        total: allRows.length,
      }),
      "import.items.commit": () => ({ familiesCreated: 49, variantsCreated: 49 }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton));
    await screen.findByTestId(TEST_IDS.nextPageButton);

    const confirmButton = screen.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton);
    expect(confirmButton.textContent).toBe("Save 48 selected");

    // Untick then re-tick row 2 on page 1 -> returns to 48 (never 49)
    const firstBox = screen.getAllByTestId(TEST_IDS.rowCheckbox)[0]!;
    await userEvent.click(firstBox);
    expect(confirmButton.textContent).toBe("Save 47 selected");
    await userEvent.click(firstBox);
    expect(confirmButton.textContent).toBe("Save 48 selected");

    // Visit short page 2 and tick the possible_duplicate row -> 49 selected
    await userEvent.click(screen.getByTestId(TEST_IDS.nextPageButton));
    expect(confirmButton.textContent).toBe("Save 48 selected");
    await userEvent.click(screen.getAllByTestId(TEST_IDS.rowCheckbox)[0]!);
    expect(confirmButton.textContent).toBe("Save 49 selected");

    // Select all counts selectable rows only (50, excluding the unchanged row)
    await userEvent.click(screen.getByTestId(TEST_IDS.selectAllButton));
    expect(confirmButton.textContent).toBe("Save 50 selected");

    // Untick page 2 row -> 49 selected, excluding only item:52
    await userEvent.click(screen.getAllByTestId(TEST_IDS.rowCheckbox)[0]!);
    expect(confirmButton.textContent).toBe("Save 49 selected");

    await userEvent.click(confirmButton);
    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-mixed", excludeKeys: ["item:52"] });
  });
});
