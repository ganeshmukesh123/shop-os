import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  IFamilyDetail,
  VariantsSetBarcodesInput,
  VariantsSetSearchNamesInput,
} from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ItemNamesPanel } from "./ItemNamesPanel";

/**
 * Spec 002 T049, PRD FR-ITM-006/007: the panel saves full lists, so it must never save before the
 * item's lists have loaded (that would wipe its names and barcodes), never drop an edit typed while
 * saving, and never hold the same code or name twice.
 */
const ELBOW = buildItem({ id: "elbow", name: "Elbow 1 inch", familyId: "elbow-family" });
const DETAIL = {
  family: {} as IFamilyDetail["family"],
  variants: [],
  conversions: [],
  barcodes: [{ id: "code-1", variantId: "elbow", code: "OLD-1", source: "shop_label" }],
  searchNames: [{ id: "name-1", variantId: "elbow", name: "bend", language: "en", kind: "trade" }],
} satisfies IFamilyDetail;
const NEVER = () => new Promise<never>(() => undefined);

function renderPanel(handlers: FakeCommandHandlers) {
  const fake = installFakeShopos({
    "families.get": () => DETAIL,
    "variants.setSearchNames": () => ({ searchNames: [] }),
    "variants.setBarcodes": () => ({ barcodes: [], sharedWith: [] }),
    ...handlers,
  });
  renderWithTheme(<ItemNamesPanel item={ELBOW} onClose={vi.fn()} />);
  return fake;
}

const saveButton = () => screen.getByRole("button", { name: uiText.names.save });
const nameBox = () => screen.getByRole("textbox", { name: uiText.names.newName });
const sentInput = <TInput,>(fake: ReturnType<typeof renderPanel>, commandName: string) =>
  fake.calls.find((call) => call.commandName === commandName)?.input as TInput;

describe("ItemNamesPanel guards (spec 002 T049, PRD FR-ITM-006)", () => {
  it("keeps Save and editing off while the item's lists are still loading", () => {
    const fake = renderPanel({ "families.get": NEVER });

    expect(saveButton()).toHaveProperty("disabled", true);
    expect(nameBox()).toHaveProperty("disabled", true);
    expect(fake.calls.map((call) => call.commandName)).toEqual(["families.get"]);
  });

  it("shows the load error and keeps Save off, so empty lists are never saved", async () => {
    const fake = renderPanel({
      "families.get": () => {
        throw new Error("Could not read the item");
      },
    });

    expect(await screen.findByText("Could not read the item")).toBeTruthy();
    expect(saveButton()).toHaveProperty("disabled", true);
    expect(fake.calls.some((call) => call.commandName === "variants.setSearchNames")).toBe(false);
  });

  it("turns editing off while saving and back on after a failed save, keeping the error", async () => {
    let failSave: (reason: Error) => void = () => undefined;
    renderPanel({
      "variants.setSearchNames": () =>
        new Promise((_resolve, reject) => {
          failSave = reject;
        }),
    });
    await screen.findByText("bend");

    await userEvent.click(saveButton());
    expect(nameBox()).toHaveProperty("disabled", true);
    expect(saveButton()).toHaveProperty("disabled", true);
    failSave(new Error("Disk is full"));

    expect(await screen.findByText("Disk is full")).toBeTruthy();
    await waitFor(() => expect(nameBox()).toHaveProperty("disabled", false));
  });

  it("refuses a code already listed, and a name already listed in any case", async () => {
    const fake = renderPanel({});
    await screen.findByText("bend");

    await userEvent.type(nameBox(), "Bend");
    await userEvent.click(screen.getByRole("button", { name: uiText.names.addName }));
    await userEvent.type(screen.getByRole("textbox", { name: uiText.names.newCode }), "OLD-1");
    await userEvent.click(screen.getByRole("button", { name: uiText.names.addCode }));
    await userEvent.click(saveButton());

    expect(screen.getByText(uiText.names.duplicateName.replace("{value}", "Bend"))).toBeTruthy();
    expect(screen.getByText(uiText.names.duplicateCode.replace("{value}", "OLD-1"))).toBeTruthy();
    expect(sentInput<VariantsSetSearchNamesInput>(fake, "variants.setSearchNames").names).toEqual([
      { name: "bend", language: "en", kind: "trade" },
    ]);
    expect(sentInput<VariantsSetBarcodesInput>(fake, "variants.setBarcodes").barcodes).toEqual([
      { code: "OLD-1", source: "shop_label" },
    ]);
  });

  it("keeps an item without a family read-only: nothing to load, nothing to save", () => {
    installFakeShopos({});
    renderWithTheme(
      <ItemNamesPanel item={buildItem({ id: "loose", name: "Loose wire" })} onClose={vi.fn()} />,
    );

    expect(saveButton()).toHaveProperty("disabled", true);
    expect(nameBox()).toHaveProperty("disabled", true);
  });

  it("adds nothing for an empty box", async () => {
    const fake = renderPanel({});
    await screen.findByText("bend");

    await userEvent.type(nameBox(), "   ");
    await userEvent.click(screen.getByRole("button", { name: uiText.names.addName }));
    await userEvent.click(saveButton());

    expect(sentInput<VariantsSetSearchNamesInput>(fake, "variants.setSearchNames").names).toEqual([
      { name: "bend", language: "en", kind: "trade" },
    ]);
  });

  it("drops the already-listed warning once the listed row is removed", async () => {
    renderPanel({});
    await screen.findByText("bend");
    const warning = uiText.names.duplicateCode.replace("{value}", "OLD-1");

    await userEvent.type(screen.getByRole("textbox", { name: uiText.names.newCode }), "OLD-1");
    await userEvent.click(screen.getByRole("button", { name: uiText.names.addCode }));
    expect(screen.getByText(warning)).toBeTruthy();
    await userEvent.click(
      screen.getByRole("button", { name: uiText.names.remove.replace("{value}", "OLD-1") }),
    );

    expect(screen.queryByText(warning)).toBeNull();
  });
});
