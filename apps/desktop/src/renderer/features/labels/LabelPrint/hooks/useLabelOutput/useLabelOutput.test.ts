import { act, renderHook } from "@testing-library/react";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useLabelOutput } from "./useLabelOutput";

/** Spec 002 T081 (FR-ITM-013): a cancelled PDF picker saves nothing; a failed print is shown. */
describe("useLabelOutput (spec 002 T081)", () => {
  it("saves no PDF and reports nothing when the save dialog is cancelled", async () => {
    const fake = installFakeShopos({ "system.pickPdfPath": () => ({ path: null }) });
    const onDone = vi.fn();
    const { result } = renderHook(() => useLabelOutput(["elbow"], onDone));

    await act(() => result.current.exportPdf());

    expect(fake.calls.map((call) => call.commandName)).toEqual(["system.pickPdfPath"]);
    expect(onDone).not.toHaveBeenCalled();
  });

  it("shows why printing failed", async () => {
    installFakeShopos({
      "labels.print": () => {
        throw Object.assign(new Error("The label printer is not connected"), { code: "PRINT" });
      },
    });
    const onDone = vi.fn();
    const { result } = renderHook(() => useLabelOutput(["elbow"], onDone));

    await act(() => result.current.print());

    expect(result.current.error).toBe("The label printer is not connected");
    expect(onDone).not.toHaveBeenCalled();
  });
});
