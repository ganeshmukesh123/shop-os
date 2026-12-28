import userEvent from "@testing-library/user-event";
import type { IFamilyDetail } from "@shopos/core";
import { apexDetail, apexPack } from "../../../../../../../tests/helpers/editFamilyFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { formFromDetail } from "../../editFamilyDraft";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS } from "./constants";
import { FamilyDetailsFields } from "./FamilyDetailsFields";

/** Spec 021 T048: the family's own fields in Edit family (FR-013, FR-015). */
function renderFields(detail: IFamilyDetail = apexDetail()) {
  const onNameChange = vi.fn();
  const onCategoryChange = vi.fn();
  const onBrandChange = vi.fn();
  renderWithTheme(
    <FamilyDetailsFields
      detail={detail}
      form={formFromDetail(detail)}
      lists={{
        categories: [{ id: "cat-paint", name: "Paints" }],
        brands: [{ id: "brand-apex", name: "Apex" }],
      }}
      onNameChange={onNameChange}
      onCategoryChange={onCategoryChange}
      onBrandChange={onBrandChange}
    />,
  );
  return { onNameChange, onCategoryChange, onBrandChange };
}

describe("FamilyDetailsFields (spec 021 US4)", () => {
  it("exposes the required family name to assistive technology", () => {
    renderFields();
    expect(screen.getByTestId(TEST_IDS.nameInput).getAttribute("aria-required")).toBe("true");
  });

  it("shows the name and passes on what is typed", async () => {
    const { onNameChange } = renderFields();

    await userEvent.type(screen.getByTestId(TEST_IDS.nameInput), "!");

    expect((screen.getByTestId(TEST_IDS.nameInput) as HTMLInputElement).value).toBe(
      "Apex Exterior Emulsion",
    );
    expect(onNameChange).toHaveBeenCalledWith("Apex Exterior Emulsion!");
  });

  it("shows kind and unit read-only, with why (FR-015)", () => {
    renderFields();

    expect(screen.getByTestId(TEST_IDS.kindText).textContent).toBe("Paint");
    expect(screen.getByTestId(TEST_IDS.unitText).textContent).toBe("pcs");
    expect(screen.getByTestId(TEST_IDS.lockReasonText).textContent).toBe(
      "Items already have stock and bills in pcs.",
    );
    expect(screen.queryByRole("combobox", { name: "Kind" })).toBeNull();
  });

  it("shows a paint family's paint and safety fields as saved", () => {
    renderFields(apexDetail([apexPack("APX1", { petroleumClass: "C", tradeLabel: "Apex" })]));

    expect(screen.getByTestId(TEST_IDS.paintList).textContent).toContain("Class C");
    expect(screen.getByTestId(TEST_IDS.paintList).textContent).toContain("Apex");
  });

  it("shows non-petroleum packs and their saved quantities", () => {
    renderFields(
      apexDetail([
        apexPack("APX1", {
          petroleumClass: "NA",
          declaredQtyMilli: 4000,
          declaredUom: "litre",
          sealedPackOnly: true,
        }),
      ]),
    );
    const summary = screen.getByTestId(TEST_IDS.paintList).textContent;
    expect(summary).toContain("Not petroleum (NA)");
    expect(summary).toContain("4 litre");
    expect(summary).toContain("Yes");
  });

  it("shows a saved quantity without inventing a missing unit", () => {
    renderFields(apexDetail([apexPack("Loose", { declaredQtyMilli: 2500 })]));
    expect(screen.getByTestId(TEST_IDS.paintList).textContent).toContain("2.5");
  });

  it("shows mixed quantities and units without assuming the first pack applies", () => {
    renderFields(
      apexDetail([
        apexPack("Small", { declaredQtyMilli: 1000, declaredUom: "litre" }),
        apexPack("Large", { declaredQtyMilli: 4000, declaredUom: "litre", baseUom: "box" }),
      ]),
    );
    expect(screen.getByTestId(TEST_IDS.paintList).textContent).toContain("Varies by item");
    expect(screen.getByTestId(TEST_IDS.unitText).textContent).toBe("mixed units");
    expect(screen.getByTestId(TEST_IDS.lockReasonText).textContent).toContain("mixed units");
  });

  it("shows warranty and tracking without paint fields for general items", () => {
    const detail = apexDetail([apexPack("Tool", { warrantyMonths: 12, isSerialTracked: true })]);
    renderFields({ ...detail, family: { ...detail.family, kind: "general" } });
    const summary = screen.getByTestId(TEST_IDS.paintList).textContent;
    expect(summary).toContain("12");
    expect(summary).toContain("Yes");
    expect(summary).not.toContain("Petroleum");
  });

  it("shows no unit or summary without items", () => {
    renderFields(apexDetail([]));
    expect(screen.getByTestId(TEST_IDS.unitText).textContent).toBe("—");
    expect(screen.queryByTestId(TEST_IDS.paintList)).toBeNull();
  });

  it("allows choosing category and brand", async () => {
    const { onCategoryChange, onBrandChange } = renderFields();
    await userEvent.click(screen.getByTestId(TEST_IDS.categorySelect));
    await userEvent.click(await screen.findByRole("option", { name: "Paints" }));
    expect(onCategoryChange).toHaveBeenCalledWith("cat-paint");
    await userEvent.click(screen.getByTestId(TEST_IDS.brandSelect));
    await userEvent.click(await screen.findByRole("option", { name: "Apex" }));
    expect(onBrandChange).toHaveBeenCalledWith("brand-apex");
  });

  it("clears both choices with None", async () => {
    const detail = apexDetail();
    const { onCategoryChange, onBrandChange } = renderFields({
      ...detail,
      family: { ...detail.family, categoryId: "cat-paint", brandId: "brand-apex" },
    });
    await userEvent.click(screen.getByTestId(TEST_IDS.categorySelect));
    await userEvent.click(await screen.findByRole("option", { name: "None" }));
    expect(onCategoryChange).toHaveBeenCalledWith("");
    await userEvent.click(screen.getByTestId(TEST_IDS.brandSelect));
    await userEvent.click(await screen.findByRole("option", { name: "None" }));
    expect(onBrandChange).toHaveBeenCalledWith("");
  });
});
