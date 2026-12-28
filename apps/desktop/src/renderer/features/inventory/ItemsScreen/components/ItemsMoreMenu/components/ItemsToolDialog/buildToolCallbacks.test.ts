import type { IFamily, ILikelyDuplicate } from "@shopos/core";
import { buildToolCallbacks } from "./buildToolCallbacks";

/** What the Items screen does after a tool under More finishes (spec 002 T103). */
function setUp() {
  const steps: string[] = [];
  const actions = {
    onImported: vi.fn(() => steps.push("reload")),
    onReversed: vi.fn(),
    onFamilySaved: vi.fn(() => steps.push("family saved")),
    onOpenExisting: vi.fn(() => steps.push("open existing")),
  };
  const onClose = vi.fn(() => steps.push("close"));
  const showToast = vi.fn(() => steps.push("toast"));
  const callbacks = buildToolCallbacks({ actions, onClose, showToast });
  return { steps, actions, showToast, callbacks };
}

const PVC_FAMILY = { id: "family-1", name: "PVC Pipe Supreme" } as IFamily;
const EXISTING_PIPE = { variantId: "variant-7", displayName: "PVC Pipe 1in" } as ILikelyDuplicate;

describe("buildToolCallbacks (spec 002 T103)", () => {
  it("a saved family closes the form, then tells the screen", () => {
    const { steps, actions, callbacks } = setUp();

    callbacks.onFamilySaved(PVC_FAMILY);

    expect(steps).toEqual(["close", "family saved"]);
    expect(actions.onFamilySaved).toHaveBeenCalledWith(PVC_FAMILY);
  });

  it("choosing the existing item over a duplicate closes the form, then opens it", () => {
    const { steps, actions, callbacks } = setUp();

    callbacks.onOpenExisting(EXISTING_PIPE);

    expect(steps).toEqual(["close", "open existing"]);
    expect(actions.onOpenExisting).toHaveBeenCalledWith(EXISTING_PIPE);
  });

  it("a finished import closes, shows the summary and reloads the list", () => {
    const { steps, showToast, callbacks } = setUp();

    callbacks.onImportDone("2980 items saved");

    expect(steps).toEqual(["close", "toast", "reload"]);
    expect(showToast).toHaveBeenCalledWith("success", "2980 items saved");
  });

  it("finished labels close and show the summary, without reloading", () => {
    const { steps, showToast, callbacks } = setUp();

    callbacks.onLabelsDone("Labels saved as labels.pdf");

    expect(steps).toEqual(["close", "toast"]);
    expect(showToast).toHaveBeenCalledWith("success", "Labels saved as labels.pdf");
  });
});
