import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../../../shared/components/Toast";
import { uiText } from "../../../../../shared/text/strings";
import { ItemsMoreMenu } from "./ItemsMoreMenu";

/** The shop's lists the New family form loads: pieces, and the Supreme brand. */
const CATALOGUE: FakeCommandHandlers = {
  "catalogue.units.list": () => ({
    units: [{ code: "pcs", label: "Pieces", dimension: "count", allowDecimal: false }],
  }),
  "catalogue.categories.list": () => ({ categories: [] }),
  "catalogue.brands.list": () => ({ brands: [{ id: "brand-1", name: "Supreme" }] }),
  "exceptions.list": () => ({ events: [] }),
  "items.merge.list": () => ({ merges: [], total: 0 }),
};

function renderMenu() {
  const fake = installFakeShopos(CATALOGUE);
  renderWithTheme(
    <ToastProvider>
      <ItemsMoreMenu
        onImported={vi.fn()}
        onReversed={vi.fn()}
        onFamilySaved={vi.fn()}
        onOpenExisting={vi.fn()}
      />
    </ToastProvider>,
  );
  return fake;
}

async function chooseTool(toolName: string) {
  await userEvent.click(screen.getByRole("button", { name: uiText.items.more }));
  await userEvent.click(await screen.findByRole("menuitem", { name: toolName }));
}

describe("ItemsMoreMenu: the Items screen's tools under More (owner request 2026-12-06)", () => {
  it("lists New family, Import, Labels, Data issues and Merge log, in that order", async () => {
    renderMenu();

    await userEvent.click(screen.getByRole("button", { name: uiText.items.more }));

    const toolNames = screen.getAllByRole("menuitem").map((menuEntry) => menuEntry.textContent);
    expect(toolNames).toEqual(["New family", "Import", "Labels", "Data issues", "Merge log"]);
  });

  it("loads nothing until a tool is chosen", () => {
    const fake = renderMenu();

    expect(fake.calls).toEqual([]);
  });

  it("New family opens the family form with the shop's units and brands", async () => {
    const fake = renderMenu();

    await chooseTool("New family");
    const dialog = await screen.findByRole("dialog", { name: uiText.family.addTitle });
    await userEvent.click(await screen.findByRole("combobox", { name: uiText.family.brand }));

    expect(dialog).toBeTruthy();
    expect(await screen.findByRole("option", { name: "Supreme" })).toBeTruthy();
    expect(fake.calls.map((sent) => sent.commandName)).toEqual(
      expect.arrayContaining(["catalogue.units.list", "catalogue.brands.list"]),
    );
  });

  it.each([
    ["Import", "Import from a file"],
    ["Labels", "Print labels"],
    ["Data issues", "Data issues"],
    ["Merge log", "Merge log"],
  ])("%s opens its dialog, and Escape closes it", async (toolName, dialogTitle) => {
    renderMenu();

    await chooseTool(toolName);
    expect(await screen.findByRole("dialog", { name: dialogTitle })).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens from the keyboard", async () => {
    renderMenu();

    screen.getByRole("button", { name: uiText.items.more }).focus();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findByRole("menu")).toBeTruthy();
  });
});
