import userEvent from "@testing-library/user-event";
import { DIALOG_SCROLL_BODY_TEST_IDS } from "../../../shared/components/DialogScrollBody/constants";
import { apexDetail } from "../../../../../tests/helpers/editFamilyFixtures";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { FAMILY_ITEMS_TABLE_TEST_IDS } from "./components/FamilyItemsTable/constants";
import { EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "./constants";
import { EditFamilyDialog } from "./EditFamilyDialog";

/** Spec 021 T051: the Edit family dialog put together (FR-016, FR-020). */
const nameRefusal = () =>
  Object.assign(new Error("A family called Apex Ultima already exists"), {
    code: "DUPLICATE_NAME",
  });

async function openDialog(isNameTaken = false) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const fake = installFakeShopos({
    "families.get": () => apexDetail(),
    "catalogue.units.list": () => ({ units: [] }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({ brands: [] }),
    "families.saveEdit": () => {
      if (isNameTaken) {
        throw nameRefusal();
      }
      return { family: apexDetail().family, variants: [] };
    },
  });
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
  it("opens on the family with Save off until something changes", async () => {
    await openDialog();

    expect(
      screen.getByRole("dialog", { name: "Edit family: Apex Exterior Emulsion" }),
    ).toBeTruthy();
    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("No changes yet");
    expect(screen.getByTestId(TEST_IDS.saveButton).hasAttribute("disabled")).toBe(true);
  });

  it("counts a changed price and saves it", async () => {
    const { fake, onSaved } = await openDialog();

    await typePrice("1450");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect(screen.getByTestId(TEST_IDS.summaryText).textContent).toBe("1 price changed");
    expect(fake.calls.map((sent) => sent.commandName)).toContain("families.saveEdit");
    expect(onSaved).toHaveBeenCalled();
  });

  it("asks before Esc discards a change, and Keep editing stays (FR-020)", async () => {
    const { onClose } = await openDialog();
    await typePrice("1450");

    await userEvent.keyboard("{Escape}");
    expect(screen.getByTestId(TEST_IDS.discardDialog).textContent).toContain(
      "Discard your changes to Apex Exterior Emulsion?",
    );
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

  it("closes at once on Esc when nothing changed", async () => {
    const { onClose } = await openDialog();

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByTestId(TEST_IDS.discardDialog)).toBeNull();
  });

  it("shows a refused save in the footer and keeps the form open", async () => {
    const { onSaved } = await openDialog(true);
    await typePrice("1450");

    await userEvent.click(screen.getByTestId(TEST_IDS.saveButton));

    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain(
      "A family called Apex Ultima already exists",
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("scrolls only its body: the title and the footer stay in place", async () => {
    await openDialog();

    const body = screen.getByTestId(DIALOG_SCROLL_BODY_TEST_IDS.body);
    expect(body.contains(screen.getAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput)[0]!)).toBe(
      true,
    );
    expect(body.contains(screen.getByTestId(TEST_IDS.saveButton))).toBe(false);
    expect(body.contains(screen.getByRole("heading", { name: /Edit family/ }))).toBe(false);
  });
});
