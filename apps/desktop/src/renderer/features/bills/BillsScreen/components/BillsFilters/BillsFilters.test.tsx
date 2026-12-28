import { fireEvent } from "@testing-library/react";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { BillsFilters } from "./BillsFilters";
import { BILLS_FILTERS_TEST_IDS } from "./constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

const EMPTY_FILTER = { number: "", from: "", to: "", customer: "" };

describe("BillsFilters", () => {
  it.each(["From date", "To date"])("shows the words %j above its date box", (label) => {
    renderWithTheme(<BillsFilters filter={EMPTY_FILTER} onChange={() => {}} />);

    expect(screen.getByTestIdWithText(BILLS_FILTERS_TEST_IDS.dateLabel, label)).toBeTruthy();
    expect(
      (screen.getByTestIdWithLabel(BILLS_FILTERS_TEST_IDS.filterInput, label) as HTMLInputElement)
        .type,
    ).toBe("date");
  });

  it("reports the chosen from date", () => {
    const onChange = vi.fn();
    renderWithTheme(<BillsFilters filter={EMPTY_FILTER} onChange={onChange} />);

    fireEvent.change(screen.getByTestIdWithLabel(BILLS_FILTERS_TEST_IDS.filterInput, "From date"), {
      target: { value: "2026-12-05" },
    });

    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_FILTER, from: "2026-12-05" });
  });
});
