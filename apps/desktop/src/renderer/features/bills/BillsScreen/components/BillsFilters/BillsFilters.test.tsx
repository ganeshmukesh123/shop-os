import { fireEvent, screen } from "@testing-library/react";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { BillsFilters } from "./BillsFilters";

const EMPTY_FILTER = { number: "", from: "", to: "", customer: "" };

describe("BillsFilters", () => {
  it.each(["From date", "To date"])("shows the words %j above its date box", (label) => {
    renderWithTheme(<BillsFilters filter={EMPTY_FILTER} onChange={() => {}} />);

    expect(screen.getByText(label)).toBeTruthy();
    expect((screen.getByLabelText(label) as HTMLInputElement).type).toBe("date");
  });

  it("reports the chosen from date", () => {
    const onChange = vi.fn();
    renderWithTheme(<BillsFilters filter={EMPTY_FILTER} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-12-05" } });

    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_FILTER, from: "2026-12-05" });
  });
});
