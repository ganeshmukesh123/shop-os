import { act, renderHook } from "@testing-library/react";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import type { IItemRowDialog } from "../../components/ItemRowDialog";
import { useItemsScreenDialogs } from "./useItemsScreenDialogs";

/** Spec 002 T100: a save that returns late closes only the dialog that started it. */
const PIPE_VARIANTS: IItemRowDialog = {
  kind: "addVariants",
  item: buildItem({ id: "pipe-1in", name: "PVC Pipe" }),
};
const ELBOW_VARIANTS: IItemRowDialog = {
  kind: "addVariants",
  item: buildItem({ id: "elbow-1in", name: "Elbow" }),
};

function renderWithElbowOpen() {
  const { result } = renderHook(() => useItemsScreenDialogs());
  act(() => result.current.openRowDialog(ELBOW_VARIANTS));
  return result;
}

describe("useItemsScreenDialogs closeRowDialog", () => {
  it("keeps Elbow's dialog open when PVC Pipe's late save asks to close its own", () => {
    const result = renderWithElbowOpen();

    act(() => result.current.closeRowDialog(PIPE_VARIANTS));

    expect(result.current.rowDialog).toBe(ELBOW_VARIANTS);
  });

  it("closes the dialog when its own save asks", () => {
    const result = renderWithElbowOpen();

    act(() => result.current.closeRowDialog(ELBOW_VARIANTS));

    expect(result.current.rowDialog).toBeNull();
  });

  it("closes whatever is open when asked with no dialog (Close button)", () => {
    const result = renderWithElbowOpen();

    act(() => result.current.closeRowDialog());

    expect(result.current.rowDialog).toBeNull();
  });
});

describe("useItemsScreenDialogs closeEditFamily", () => {
  it("keeps a newer Edit family session open when an earlier save finishes late (T100)", () => {
    const { result } = renderHook(() => useItemsScreenDialogs());
    act(() => result.current.openEditFamily("family-apex"));
    const firstSession = result.current.editingFamily!;

    act(() => result.current.openEditFamily("family-apex"));
    const reopenedSession = result.current.editingFamily!;
    act(() => result.current.closeEditFamily(firstSession));

    expect(result.current.editingFamily).toBe(reopenedSession);
  });

  it("closes Edit family when its own session or the Close button asks", () => {
    const { result } = renderHook(() => useItemsScreenDialogs());
    act(() => result.current.openEditFamily("family-apex"));
    const session = result.current.editingFamily!;

    act(() => result.current.closeEditFamily(session));
    expect(result.current.editingFamily).toBeNull();

    act(() => result.current.openEditFamily("family-pvc"));
    act(() => result.current.closeEditFamily());
    expect(result.current.editingFamily).toBeNull();
  });
});
