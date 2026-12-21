import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../../../shared/components/Toast";
import { TOAST_TEST_IDS } from "../../../../../shared/components/Toast/constants";
import { useItemsScreenDialogs } from "../useItemsScreenDialogs";
import { useItemActionHandlers } from "./useItemActionHandlers";

/** Spec 021: one item's actions open its dialog, or save Deactivate and Reactivate at once. */
const TUBE_LIGHT = buildItem({ id: "tube-40w", name: "Tube Light 40W" });

const withToasts = ({ children }: { children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

function renderHandlers(onChanged = vi.fn()) {
  const { result } = renderHook(
    () => {
      const dialogs = useItemsScreenDialogs();
      return { dialogs, handlersFor: useItemActionHandlers(dialogs, onChanged) };
    },
    { wrapper: withToasts },
  );
  return { result, onChanged };
}

describe("useItemActionHandlers (spec 021)", () => {
  it("deactivates an active item, then reloads", async () => {
    const fake = installFakeShopos({
      "items.update": () => ({ item: { ...TUBE_LIGHT, active: false } }),
    });
    const { result, onChanged } = renderHandlers();

    await act(async () => result.current.handlersFor(TUBE_LIGHT).onToggleActive());

    expect(fake.calls).toEqual([
      { commandName: "items.update", input: { id: "tube-40w", active: false } },
    ]);
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it("reactivates an inactive item", async () => {
    const fake = installFakeShopos({ "items.update": () => ({ item: TUBE_LIGHT }) });
    const { result } = renderHandlers();

    await act(async () =>
      result.current.handlersFor({ ...TUBE_LIGHT, active: false }).onToggleActive(),
    );

    expect(fake.calls[0]?.input).toEqual({ id: "tube-40w", active: true });
  });

  it("shows why a save failed, and does not reload", async () => {
    installFakeShopos({
      "items.update": () => {
        throw new Error("Could not save Tube Light 40W");
      },
    });
    const { result, onChanged } = renderHandlers();

    await act(async () => result.current.handlersFor(TUBE_LIGHT).onToggleActive());

    expect(
      await screen.findByTestIdWithText(TOAST_TEST_IDS.text, "Could not save Tube Light 40W"),
    ).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("opens the item's own dialog for Edit, Adjust stock and Merge", () => {
    installFakeShopos();
    const { result } = renderHandlers();

    act(() => result.current.handlersFor(TUBE_LIGHT).onEdit());
    act(() => result.current.handlersFor(TUBE_LIGHT).onAdjust());
    act(() => result.current.handlersFor(TUBE_LIGHT).onMerge());

    expect(result.current.dialogs).toMatchObject({
      form: { item: TUBE_LIGHT },
      adjusting: TUBE_LIGHT,
      rowDialog: { kind: "merge", item: TUBE_LIGHT },
    });
  });

  it.each([
    ["onUnits", "units"],
    ["onNames", "names"],
    ["onHistory", "history"],
    ["onAddVariants", "addVariants"],
  ] as const)("%s opens the item's %s dialog", (handlerName, dialogKind) => {
    installFakeShopos();
    const { result } = renderHandlers();

    act(() => result.current.handlersFor(TUBE_LIGHT)[handlerName]());

    expect(result.current.dialogs.rowDialog).toEqual({ kind: dialogKind, item: TUBE_LIGHT });
  });
});
