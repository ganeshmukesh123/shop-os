import { screen } from "@testing-library/react";
import { errorSaidFor } from "../../../../../../../tests/helpers/errorSaidFor";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { ReasonField } from "./ReasonField";

/** Issue 269: the reason box says it is invalid only when it is the thing that is missing. */
const reasonBox = () => screen.getByRole("textbox", { name: uiText.merge.reason });

const renderField = (reason: string, error: string | null) =>
  renderWithTheme(<ReasonField reason={reason} error={error} onReason={vi.fn()} />);

describe("ReasonField (issue 269)", () => {
  it("marks an empty reason invalid once Merge asked for it", () => {
    renderField("  ", uiText.merge.reasonRequired);

    expect(errorSaidFor(reasonBox())).toContain(uiText.merge.reasonRequired);
  });

  it.each([
    ["nothing is wrong yet", "", null],
    ["something else failed", "", "These items are already merged"],
    ["the reason has since been typed", "Entered twice", uiText.merge.reasonRequired],
  ])("leaves the box unmarked when %s", (_situation, reason, error) => {
    renderField(reason, error);

    expect(reasonBox().getAttribute("aria-invalid")).toBeNull();
  });
});
