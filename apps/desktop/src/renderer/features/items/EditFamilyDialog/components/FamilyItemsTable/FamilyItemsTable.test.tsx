import userEvent from "@testing-library/user-event";
import {
  apexDetail,
  apexPack,
  tenLitreCombinations,
} from "../../../../../../../tests/helpers/editFamilyFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { formFromDetail } from "../../editFamilyDraft";
import { setItem, withCombinations } from "../../editFamilyUpdates";
import type { IEditFamilyForm, IRowProblem } from "../../types";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "./constants";
import { FamilyItemsTable } from "./FamilyItemsTable";

/** Spec 021 T050: the family's items, and the new ones, in Edit family (FR-016, FR-017). */
const detail = apexDetail();
const APX1 = "apex-apx1-4l";
const APX2 = "apex-apx2-4l";

function renderTable(form: IEditFamilyForm = formFromDetail(detail), problems: IRowProblem[] = []) {
  const onItemChange = vi.fn();
  const onNewRowChange = vi.fn();
  renderWithTheme(
    <FamilyItemsTable
      form={form}
      problems={problems}
      onItemChange={onItemChange}
      onNewRowChange={onNewRowChange}
    />,
  );
  return { onItemChange, onNewRowChange };
}

const priceInput = (name: string) =>
  screen.getByTestIdWithRole(TEST_IDS.priceInput, { role: "textbox", name: `Price of ${name}` });

describe("FamilyItemsTable (spec 021 US4)", () => {
  it("omits merged items but retains inactive items", () => {
    renderTable(
      formFromDetail(
        apexDetail([
          apexPack("APX1", { mergedIntoId: APX2, isActive: false }),
          apexPack("APX2", { isActive: false }),
        ]),
      ),
    );
    expect(screen.getAllByTestId(TEST_IDS.itemRow)).toHaveLength(1);
    expect(screen.getByTestId(TEST_IDS.inactiveText).textContent).toBe("Inactive");
  });
  it("labels reactivation and describes a refused checkbox in the item column", () => {
    const form = formFromDetail(apexDetail([apexPack("APX1", { isActive: false })]));
    renderTable(setItem(form, APX1, { isActive: true }), [
      { rowKey: APX1, field: "isActive", message: "Merged" },
    ]);
    expect(screen.getByTestId(TEST_IDS.inactiveText).textContent).toBe("will be sold again");
    const checkbox = screen.getByTestId(TEST_IDS.activeCheckbox);
    const error = screen.getByTestId(TEST_IDS.rowErrorText);
    expect(error.closest("th")?.textContent).toContain("Merged");
    expect(checkbox.getAttribute("aria-invalid")).toBe("true");
    expect(checkbox.getAttribute("aria-describedby")).toBe(error.id);
  });
  it("keeps unexpected refusal fields visible and ignores invalid price changes", () => {
    renderTable(setItem(formFromDetail(detail), APX1, { priceText: "abc" }), [
      { rowKey: APX1, field: "price", message: "Check this row" },
    ]);
    expect(screen.queryByTestId(TEST_IDS.wasText)).toBeNull();
    expect(screen.getByTestId(TEST_IDS.rowErrorText).textContent).toBe("Check this row");
  });
  it("shows duplicate combinations in the name cell and labels opening stock", () => {
    const combos = tenLitreCombinations(["APX1"]);
    renderTable(withCombinations(formFromDetail(detail), combos, detail), [
      { rowKey: combos[0]!.axisSignature, field: "axes", message: "Duplicate combination" },
    ]);
    expect(screen.getByTestId(TEST_IDS.rowErrorText).closest("th")?.textContent).toContain(
      "Duplicate combination",
    );
    expect(screen.getByTestId(TEST_IDS.table).textContent).toContain("Opening stock");
    expect(screen.getByTestId(TEST_IDS.openingInput).getAttribute("inputmode")).toBe("decimal");
  });
  it("lists each item with its price, stock and HSN; stock cannot be typed", () => {
    renderTable();

    expect((priceInput("APX1 4 L") as HTMLInputElement).value).toBe("1420.00");
    expect(screen.getAllByTestId(TEST_IDS.stockText)[0]?.textContent).toBe("10 pcs");
    expect(screen.queryByRole("textbox", { name: /Stock/ })).toBeNull();
  });

  it("passes on a typed price and an unticked item", async () => {
    const { onItemChange } = renderTable();

    await userEvent.type(priceInput("APX2 4 L"), "5");
    await userEvent.click(
      screen.getByTestIdWithRole(TEST_IDS.activeCheckbox, {
        role: "checkbox",
        name: "Sell APX2 4 L",
      }),
    );

    expect(onItemChange).toHaveBeenCalledWith(APX2, { priceText: "1420.005" });
    expect(onItemChange).toHaveBeenCalledWith(APX2, { isActive: false });
  });

  it("shows the old price under a changed one, and says an unticked item will be inactive", () => {
    const priced = setItem(formFromDetail(detail), APX1, { priceText: "1450" });
    renderTable(setItem(priced, APX2, { isActive: false }));

    expect(screen.getByTestId(TEST_IDS.wasText).textContent).toBe("was ₹1,420.00");
    expect(screen.getByTestId(TEST_IDS.inactiveText).textContent).toBe("will be inactive");
  });

  it("marks new rows new, with price and opening stock to type", async () => {
    const form = withCombinations(formFromDetail(detail), tenLitreCombinations(["APX1"]), detail);
    const { onNewRowChange } = renderTable(form);

    await userEvent.type(
      screen.getByTestIdWithRole(TEST_IDS.openingInput, {
        role: "textbox",
        name: "Opening stock of APX1 10 L",
      }),
      "2",
    );

    expect(screen.getByTestId(TEST_IDS.newBadge).textContent).toBe("new");
    expect(onNewRowChange).toHaveBeenCalledWith("base_type=apx1|pack_size=10 l", {
      openingText: "2",
    });
  });

  it("shows a row's problem beside its field and marks the field", () => {
    renderTable(formFromDetail(detail), [
      { rowKey: APX1, field: "pricePaise", message: "Enter a price in rupees, like 345.00" },
    ]);

    expect(screen.getByTestId(TEST_IDS.rowErrorText).textContent).toBe(
      "Enter a price in rupees, like 345.00",
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(priceInput("APX1 4 L").getAttribute("aria-describedby")).toBe(
      screen.getByTestId(TEST_IDS.rowErrorText).id,
    );
    expect(priceInput("APX1 4 L").getAttribute("inputmode")).toBe("decimal");
    expect(screen.getAllByTestId(TEST_IDS.hsnInput)[0]?.getAttribute("inputmode")).toBe("numeric");
    expect(priceInput("APX1 4 L").getAttribute("aria-invalid")).toBe("true");
  });
});
