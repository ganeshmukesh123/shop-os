import { useState } from "react";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apexDetail, tenLitreCombinations } from "../../../../../tests/helpers/editFamilyFixtures";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DIALOG_SCROLL_BODY_TEST_IDS,
} from "../../../shared/components/DialogScrollBody/constants";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS } from "./components/FamilyAttributeValues/constants";
import { FAMILY_ITEMS_TABLE_TEST_IDS } from "./components/FamilyItemsTable/constants";
import { EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "./constants";
import { EditFamilyDialog } from "./EditFamilyDialog";

/** Spec 021 T051: the Edit family dialog put together (FR-016, FR-020). */
const nameRefusal = () =>
  Object.assign(new Error("A family called Apex Ultima already exists"), {
    code: "DUPLICATE_NAME",
  });

type FakeOverrides = Parameters<typeof installFakeShopos>[0];

function installDefaultFake(overrides: FakeOverrides = {}) {
  return installFakeShopos({
    "families.get": () => apexDetail(),
    "families.previewVariants": () => ({ combinations: tenLitreCombinations(["APX1"]) }),
    "catalogue.units.list": () => ({ units: [] }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({ brands: [] }),
    "families.saveEdit": () => ({ family: apexDetail().family, variants: [] }),
    ...overrides,
  });
}

async function openDialog(overrides: FakeOverrides = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const fake = installDefaultFake(overrides);
  renderWithTheme(<EditFamilyDialog familyId="family-apex" onClose={onClose} onSaved={onSaved} />);
  await screen.findAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput);
  return { fake, onClose, onSaved };
}

const typePrice = async (priceText: string) => {
  const [firstPrice] = screen.getAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput);
  await userEvent.clear(firstPrice!);
  await userEvent.type(firstPrice!, priceText);
};

describe("EditFamilyDialog (spec 021 US4)", () => {
  it("opens on the family with Save off until a real change is made", async () => {
    await openDialog();

    expect(
      screen.getByRole("dialog", { name: "Edit family: Apex Exterior Emulsion" }),
    ).toBeTruthy();
    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("No changes yet");
    expect(screen.getByTestId(TEST_IDS.saveButton).hasAttribute("disabled")).toBe(true);

    await typePrice("1420");
    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("No changes yet");
    expect(screen.getByTestId(TEST_IDS.saveButton).hasAttribute("disabled")).toBe(true);
  });

  it("counts a changed price and sends the exact saveEdit payload", async () => {
    const { fake, onSaved } = await openDialog();

    await typePrice("1450");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("1 price changed");
    const saveCalls = fake.calls.filter((sent) => sent.commandName === "families.saveEdit");
    expect(saveCalls.map((sent) => sent.input)).toEqual([
      {
        familyId: "family-apex",
        family: {},
        itemChanges: [{ variantId: "apex-apx1-4l", pricePaise: 145_000 }],
        newItems: [],
      },
    ]);
    expect(onSaved).toHaveBeenCalled();
  });

  it("refuses un-previewed new values until Show combinations is pressed", async () => {
    const { fake, onSaved } = await openDialog();
    const [, packSizeInput] = screen.getAllByTestId(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.newValueInput);
    await userEvent.type(packSizeInput!, "10 L");

    expect(screen.getByTestId(TEST_IDS.saveButton).hasAttribute("disabled")).toBe(true);
    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe(
      "Press Show combinations to add these values",
    );

    await typePrice("1450");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));
    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain(
      "Press Show combinations to add these values",
    );
    expect(fake.calls.some((sent) => sent.commandName === "families.saveEdit")).toBe(false);
    expect(onSaved).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByTestId(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.showCombinationsButton),
    );
    await waitFor(() =>
      expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("1 price changed · 1 new"),
    );
    expect(screen.queryByTestId(TEST_IDS.errorMessage)).toBeNull();
  });

  it("asks before Esc or overlay click discards a change, and Esc or Keep editing stays (FR-020)", async () => {
    const { onClose } = await openDialog();
    await typePrice("1450");

    await userEvent.keyboard("{Escape}");
    expect(screen.getByTestId(TEST_IDS.discardDialog).textContent).toContain(
      "Discard your changes to Apex Exterior Emulsion?",
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByTestId(TEST_IDS.discardDialog)).toBeNull();

    const overlay = screen.getByTestId(TEST_IDS.dialog).parentElement!;
    await userEvent.click(overlay);
    expect(await screen.findByTestId(TEST_IDS.discardDialog)).toBeTruthy();
    await userEvent.click(screen.getByTestId(TEST_IDS.keepEditingButton));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByTestId(TEST_IDS.discardDialog)).toBeNull();
  });

  it("closes after Discard changes", async () => {
    const { onClose } = await openDialog();
    await typePrice("1450");

    await userEvent.click(screen.getByTestId(TEST_IDS.closeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.discardButton));

    expect(onClose).toHaveBeenCalled();
  });

  it("closes at once on Esc when nothing changed and returns focus to the opener", async () => {
    installDefaultFake();
    function OpenerHarness() {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setIsOpen(true)}>
            Open edit
          </button>
          {isOpen && (
            <EditFamilyDialog
              familyId="family-apex"
              onClose={() => setIsOpen(false)}
              onSaved={vi.fn()}
            />
          )}
        </>
      );
    }
    renderWithTheme(<OpenerHarness />);
    const opener = screen.getByRole("button", { name: "Open edit" });
    await userEvent.click(opener);
    await screen.findAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput);

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByTestId(TEST_IDS.dialog)).toBeNull());
    expect(screen.queryByTestId(TEST_IDS.discardDialog)).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("blocks Close and Esc while families.saveEdit is in flight", async () => {
    let resolveSave!: (value: {
      family: ReturnType<typeof apexDetail>["family"];
      variants: ReturnType<typeof apexDetail>["variants"];
    }) => void;
    const { onClose, onSaved } = await openDialog({
      "families.saveEdit": () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    });
    await typePrice("1450");

    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));
    expect(screen.getByTestId(TEST_IDS.closeButton).hasAttribute("disabled")).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId(TEST_IDS.discardDialog)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    resolveSave({ family: apexDetail().family, variants: [] });
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  });

  it("renders a families.get load error without leaving loading text, and surfaces catalogue errors", async () => {
    installDefaultFake({
      "families.get": () => {
        throw new Error("DB locked");
      },
    });
    const first = renderWithTheme(
      <EditFamilyDialog familyId="family-apex" onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain("DB locked");
    expect(screen.queryByText("Reading the family…")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Edit family" })).toBeTruthy();
    first.unmount();

    await openDialog({
      "catalogue.categories.list": () => {
        throw new Error("Categories offline");
      },
    });
    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain(
      "Categories offline",
    );
  });

  it("shows a refused save in the footer and keeps the form open", async () => {
    const { onSaved } = await openDialog({
      "families.saveEdit": () => {
        throw nameRefusal();
      },
    });
    await typePrice("1450");

    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain(
      "A family called Apex Ultima already exists",
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("scrolls only its body: the title and the footer stay in place", async () => {
    await openDialog();

    expect(screen.getByTestId(TEST_IDS.dialog).className).toContain(DIALOG_FIXED_ENDS_CLASS);
    const body = screen.getByTestId(DIALOG_SCROLL_BODY_TEST_IDS.body);
    expect(body.contains(screen.getAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput)[0]!)).toBe(
      true,
    );
    expect(body.contains(screen.getByTestId(TEST_IDS.saveButton))).toBe(false);
    expect(body.contains(screen.getByRole("heading", { name: /Edit family/ }))).toBe(false);
  });
});
