import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItemImportPreview, ImportCommitInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ImportPreview } from "./ImportPreview";

/** Spec 002 T080 (FR-011, quickstart 4 step 2): the import preview, and confirming it. */
const PREVIEW: IItemImportPreview = {
  previewId: "preview-1",
  rowsOk: 2_980,
  errors: [{ row: 5, column: "Unit", message: "Unit is required" }],
  duplicateGroups: [
    { rows: [2, 4], existing: [] },
    {
      rows: [9],
      existing: [{ variantId: "pipe-1", displayName: "PVC Pipe 1 in", reason: "similar_name" }],
    },
  ],
  missingUnits: ["coil"],
  alreadyInShop: [12, 13],
};

function renderPreview() {
  const fake = installFakeShopos({
    "import.pickFile": () => ({ path: "/shop/items.csv" }),
    "import.items.preview": () => PREVIEW,
    "import.items.commit": () => ({ familiesCreated: 120, variantsCreated: 2_980 }),
  });
  const onDone = vi.fn();
  renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={onDone} />);
  return { fake, onDone };
}

describe("ImportPreview shades imported again (spec 002 T092)", () => {
  it("says how many are unchanged, new versions and new shades", async () => {
    installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/shades.csv" }),
      "import.shades.preview": () => ({
        previewId: "preview-2",
        shadesOk: 50,
        formulasOk: 50,
        errors: [],
        unchanged: 48,
        newVersions: 2,
        newShades: 0,
      }),
    });
    renderWithTheme(<ImportPreview onClose={vi.fn()} onDone={vi.fn()} />);
    const text = uiText.importFile;

    await userEvent.click(screen.getByRole("radio", { name: text.kinds.shades }));
    await userEvent.click(screen.getByRole("button", { name: text.chooseFile }));

    expect(
      await screen.findByText(
        text.shadePlan
          .replace("{unchanged}", "48")
          .replace("{versions}", "2")
          .replace("{shades}", "0"),
      ),
    ).toBeTruthy();
  });
});

describe("ImportPreview (spec 002 T080)", () => {
  it("shows the rows ready, every error with row and column, duplicates, missing units", async () => {
    renderPreview();
    const text = uiText.importFile;

    await userEvent.click(screen.getByRole("button", { name: text.chooseFile }));

    expect(await screen.findByText(text.rowsOk.replace("{count}", "2980"))).toBeTruthy();
    const errorRow = screen.getByRole("rowheader", { name: "5" }).closest("tr")!;
    expect(within(errorRow).getByText("Unit")).toBeTruthy();
    expect(within(errorRow).getByText("Unit is required")).toBeTruthy();
    expect(screen.getByText(text.twinRows.replace("{rows}", "2, 4"))).toBeTruthy();
    expect(
      screen.getByText(
        text.likeExisting.replace("{rows}", "9").replace("{items}", "PVC Pipe 1 in"),
      ),
    ).toBeTruthy();
    expect(screen.getByText(text.missingUnits.replace("{units}", "coil"))).toBeTruthy();
    expect(screen.getByText(text.alreadyInShop.replace("{count}", "2"))).toBeTruthy();
  });

  it("keeps Confirm off while there are errors, until they are left out", async () => {
    const { fake, onDone } = renderPreview();
    const text = uiText.importFile;
    await userEvent.click(screen.getByRole("button", { name: text.chooseFile }));
    const confirm = await screen.findByRole("button", { name: text.confirm });

    expect(confirm.hasAttribute("disabled")).toBe(true);
    await userEvent.click(screen.getByRole("checkbox", { name: text.excludeErrors }));
    await userEvent.click(confirm);

    const sent = fake.calls.find((call) => call.commandName === "import.items.commit")!
      .input as ImportCommitInput;
    expect(sent).toEqual({ previewId: "preview-1", excludeErrorRows: true });
    expect(onDone).toHaveBeenCalledWith(
      text.doneItems.replace("{families}", "120").replace("{items}", "2980"),
    );
  });
});
