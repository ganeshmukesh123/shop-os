import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { apexDetail, apexPack } from "../../../../../../../tests/helpers/editFamilyFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS as TEST_IDS } from "./constants";
import { FamilyAttributeValues } from "./FamilyAttributeValues";

/** Spec 021 T049: attribute values, read-only, and new values to add (FR-014, add-only). */
function renderValues(isNoneNew = false, detail = apexDetail()) {
  const onNewValuesChange = vi.fn();
  const onShowCombinations = vi.fn();
  function AttributeForm() {
    const [values, setValues] = useState<Record<string, string>>({ pack_size: "10" });
    function changeValues(axisKey: string, text: string) {
      setValues((previous) => ({ ...previous, [axisKey]: text }));
      onNewValuesChange(axisKey, text);
    }
    return (
      <FamilyAttributeValues
        detail={detail}
        newValuesText={values}
        isNoneNew={isNoneNew}
        onNewValuesChange={changeValues}
        onShowCombinations={onShowCombinations}
      />
    );
  }
  renderWithTheme(<AttributeForm />);
  return { onNewValuesChange, onShowCombinations };
}

describe("FamilyAttributeValues (spec 021 US4)", () => {
  it("hides combinations for a family without attributes", () => {
    const detail = apexDetail();
    renderValues(false, { ...detail, family: { ...detail.family, axisKeys: [] } });
    expect(screen.queryByTestId(TEST_IDS.showCombinationsButton)).toBeNull();
  });

  it("preserves commas inside a saved value", () => {
    renderValues(false, apexDetail([apexPack("White, matt")]));
    expect(screen.getAllByTestId(TEST_IDS.valueBadge).map((badge) => badge.textContent)).toEqual([
      "White, matt",
      "4 L",
    ]);
  });

  it("shows each attribute's saved values as words that cannot be changed", () => {
    renderValues();

    expect(screen.getAllByTestId(TEST_IDS.valueBadge).map((badge) => badge.textContent)).toEqual([
      "APX1",
      "APX2",
      "4 L",
    ]);
    expect(screen.queryByRole("button", { name: /APX1/ })).toBeNull();
  });

  it("takes new values per attribute and lists their combinations on request", async () => {
    const { onNewValuesChange, onShowCombinations } = renderValues();

    const packSize = screen.getByTestIdWithRole(TEST_IDS.newValueInput, {
      role: "textbox",
      name: "Add Pack size values",
    }) as HTMLInputElement;
    await userEvent.type(packSize, " L");

    expect(packSize.value).toBe("10 L");
    expect(onNewValuesChange).toHaveBeenLastCalledWith("pack_size", "10 L");
    await userEvent.click(screen.getByTestId(TEST_IDS.showCombinationsButton));
    expect(onShowCombinations).toHaveBeenCalledTimes(1);
  });

  it("starts an omitted attribute empty and reports edits for that axis", async () => {
    const { onNewValuesChange } = renderValues();
    const base = screen.getByTestIdWithRole(TEST_IDS.newValueInput, {
      role: "textbox",
      name: "Add Base type values",
    }) as HTMLInputElement;
    expect(base.value).toBe("");

    await userEvent.type(base, "APX3");

    expect(base.value).toBe("APX3");
    expect(onNewValuesChange).toHaveBeenLastCalledWith("base_type", "APX3");
  });

  it("says when the values make no new item", () => {
    renderValues(true);

    expect(screen.getByTestId(TEST_IDS.noneNewText).textContent).toBe(
      "These values make no new items.",
    );
  });
});
