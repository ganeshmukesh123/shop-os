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
  renderWithTheme(
    <FamilyDetailsFields
      detail={detail}
      form={formFromDetail(detail)}
      lists={{ categories: [{ id: "cat-paint", name: "Paints" }], brands: [] }}
      onNameChange={onNameChange}
      onCategoryChange={vi.fn()}
      onBrandChange={vi.fn()}
    />,
  );
  return onNameChange;
}

describe("FamilyDetailsFields (spec 021 US4)", () => {
  it("shows the name and passes on what is typed", async () => {
    const onNameChange = renderFields();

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

  it("has no paint and safety part for a general family", () => {
    const general = apexDetail();
    renderFields({ ...general, family: { ...general.family, kind: "general" } });

    expect(screen.queryByTestId(TEST_IDS.paintList)).toBeNull();
  });
});
