import { errorSaidFor } from "../../../../../../../tests/helpers/errorSaidFor";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { uiText } from "../../../../../shared/text/strings";
import { REASON_FIELD_TEST_IDS } from "./constants";
import { ReasonField } from "./ReasonField";

/** Issue 269: the reason box says it is invalid only when marked with a message id. */
const reasonBox = () => screen.getByTestId(REASON_FIELD_TEST_IDS.reasonInput);

describe("ReasonField (issue 269)", () => {
  it("marks the box invalid and points it at the error message when isInvalid is set", () => {
    renderWithTheme(
      <>
        <ReasonField reason="  " isInvalid errorId="merge-err" onReason={vi.fn()} />
        <p id="merge-err">{uiText.merge.reasonRequired}</p>
      </>,
    );

    expect(errorSaidFor(reasonBox())).toContain(uiText.merge.reasonRequired);
  });

  it("leaves the box unmarked when valid or when no error id is supplied", () => {
    const { rerender } = renderWithTheme(<ReasonField reason="" onReason={vi.fn()} />);
    expect(reasonBox().getAttribute("aria-invalid")).toBeNull();

    rerender(<ReasonField reason="" isInvalid errorId="" onReason={vi.fn()} />);
    expect(reasonBox().getAttribute("aria-invalid")).toBeNull();
  });
});
