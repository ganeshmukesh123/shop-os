import { act, renderHook } from "@testing-library/react";
import type { IShadeImportPreview } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { uiText } from "../../../../../shared/text/strings";
import { useImportFile } from "./useImportFile";

/** Spec 002 T080 (FR-011): choose a file, preview it, then confirm; failures are shown. */
const SHADE_PREVIEW = {
  previewId: "shade-preview-1",
  errors: [{ row: 4, column: "Colorant", message: "Unknown colorant" }],
} as unknown as IShadeImportPreview;

const failing = (message: string) => () => {
  throw Object.assign(new Error(message), { code: "VALIDATION" });
};

describe("useImportFile (spec 002 T080)", () => {
  it("previews nothing when the file picker is closed without a file", async () => {
    const fake = installFakeShopos({ "import.pickFile": () => ({ path: null }) });
    const { result } = renderHook(() => useImportFile(vi.fn()));

    await act(() => result.current.choose());

    expect(result.current.result).toBeNull();
    expect(fake.calls.map((call) => call.commandName)).toEqual(["import.pickFile"]);
  });

  it("previews a shade card and saves it with its error rows left out", async () => {
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/shades.csv" }),
      "import.shades.preview": () => SHADE_PREVIEW,
      "import.shades.commit": () => ({ shadesCreated: 12, formulasCreated: 30 }),
    });
    const onDone = vi.fn();
    const { result } = renderHook(() => useImportFile(onDone));
    act(() => result.current.setKind("shades"));

    await act(() => result.current.choose());
    expect(result.current.canConfirm).toBe(false);
    act(() => result.current.setIsExcluded(true));
    await act(() => result.current.confirm());

    expect(fake.calls.at(-1)!.input).toEqual({
      previewId: "shade-preview-1",
      excludeErrorRows: true,
    });
    expect(onDone).toHaveBeenCalledWith(
      uiText.importFile.doneShades.replace("{shades}", "12").replace("{formulas}", "30"),
    );
  });

  it("shows why a preview or a save failed", async () => {
    installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/items.csv" }),
      "import.items.preview": failing("This file cannot be read"),
    });
    const { result } = renderHook(() => useImportFile(vi.fn()));

    await act(() => result.current.choose());

    expect(result.current.error).toBe("This file cannot be read");
  });

  it("shows a failed save, and does nothing on Confirm before a file is chosen", async () => {
    const fake = installFakeShopos({
      "import.pickFile": () => ({ path: "/shop/shades.csv" }),
      "import.shades.preview": () => ({ ...SHADE_PREVIEW, errors: [] }),
      "import.shades.commit": failing("The preview has expired. Open the file again"),
    });
    const onDone = vi.fn();
    const { result } = renderHook(() => useImportFile(onDone));
    await act(() => result.current.confirm());
    expect(fake.calls).toEqual([]);
    act(() => result.current.setKind("shades"));

    await act(() => result.current.choose());
    await act(() => result.current.confirm());

    expect(result.current.error).toBe("The preview has expired. Open the file again");
    expect(onDone).not.toHaveBeenCalled();
  });
});
