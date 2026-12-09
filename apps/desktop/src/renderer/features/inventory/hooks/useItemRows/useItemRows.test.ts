import { act, renderHook, waitFor } from "@testing-library/react";
import type { IItemListItemRow, IItemListPage } from "@shopos/core";
import { installFakeShopos } from "../../../../../../tests/helpers/fakeShopos";
import { useItemRows } from "./useItemRows";

const ANCHOR_SWITCH: IItemListItemRow = {
  kind: "item",
  id: "item-anchor",
  name: "Anchor switch 6A",
  itemCode: "ANC-6A",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 3_500,
  stockMilli: 205_000,
  isActive: true,
  needsCorrection: false,
  familyId: "family-anchor",
};

const TUBE_LIGHT: IItemListItemRow = { ...ANCHOR_SWITCH, id: "item-tube", name: "Tube Light 40W" };

/** One answer per call, held back until the test settles it. */
function heldAnswers() {
  const pending: { resolve: (answer: IItemListPage) => void; reject: (failure: Error) => void }[] =
    [];
  const answer = () =>
    new Promise<IItemListPage>((resolve, reject) => {
      pending.push({ resolve, reject });
    });
  return { pending, answer };
}

const sentInputs = (calls: { commandName: string; input: unknown }[]) =>
  calls.filter((sent) => sent.commandName === "items.listRows").map((sent) => sent.input);

describe("useItemRows (spec 021 T014)", () => {
  it("loads the first page of the chosen tile", async () => {
    const fake = installFakeShopos({
      "items.listRows": () => ({ rows: [ANCHOR_SWITCH], total: 41, itemTotal: 44 }),
    });

    const { result } = renderHook(() => useItemRows({ tile: "inactive", query: "", view: "flat" }));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toEqual([ANCHOR_SWITCH]);
    expect(result.current.total).toBe(41);
    expect(result.current.itemTotal).toBe(44);
    expect(sentInputs(fake.calls)).toEqual([
      { tile: "inactive", view: "flat", limit: 200, offset: 0 },
    ]);
  });

  it("sends the search text when there is one", async () => {
    const fake = installFakeShopos({
      "items.listRows": () => ({ rows: [], total: 0, itemTotal: 0 }),
    });

    renderHook(() => useItemRows({ tile: "allActive", query: "tap", view: "byFamily" }));

    await waitFor(() =>
      expect(sentInputs(fake.calls)[0]).toMatchObject({ query: "tap", view: "byFamily" }),
    );
  });

  it("asks again on reload", async () => {
    const fake = installFakeShopos({
      "items.listRows": () => ({ rows: [], total: 0, itemTotal: 0 }),
    });
    const { result } = renderHook(() =>
      useItemRows({ tile: "allActive", query: "", view: "flat" }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.reload());

    await waitFor(() => expect(sentInputs(fake.calls)).toHaveLength(2));
  });

  it("shows no rows when the command fails", async () => {
    installFakeShopos({});

    const { result } = renderHook(() =>
      useItemRows({ tile: "allActive", query: "", view: "flat" }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toEqual([]);
  });

  it("ignores an older answer that arrives after the newer one", async () => {
    const held = heldAnswers();
    installFakeShopos({ "items.listRows": held.answer });
    const { result, rerender } = renderHook((filter) => useItemRows(filter), {
      initialProps: { tile: "allActive" as const, query: "", view: "flat" as const },
    });
    await waitFor(() => expect(held.pending).toHaveLength(1));

    rerender({ tile: "allActive", query: "tube", view: "flat" });
    await waitFor(() => expect(held.pending).toHaveLength(2));
    await act(async () => held.pending[1]!.resolve({ rows: [TUBE_LIGHT], total: 1, itemTotal: 1 }));
    await act(async () =>
      held.pending[0]!.resolve({ rows: [ANCHOR_SWITCH], total: 41, itemTotal: 44 }),
    );

    expect(result.current.rows).toEqual([TUBE_LIGHT]);
    expect(result.current.total).toBe(1);
    expect(result.current.loading).toBe(false);
  });

  it("ignores an older failure that arrives after the newer answer", async () => {
    const held = heldAnswers();
    installFakeShopos({ "items.listRows": held.answer });
    const { result } = renderHook(() =>
      useItemRows({ tile: "allActive", query: "", view: "flat" }),
    );
    await waitFor(() => expect(held.pending).toHaveLength(1));

    act(() => result.current.reload());
    await waitFor(() => expect(held.pending).toHaveLength(2));
    await act(async () => held.pending[1]!.resolve({ rows: [TUBE_LIGHT], total: 1, itemTotal: 1 }));
    await act(async () => held.pending[0]!.reject(new Error("Database busy")));

    expect(result.current.rows).toEqual([TUBE_LIGHT]);
    expect(result.current.total).toBe(1);
  });

  it("clears both totals with the rows when a later request fails", async () => {
    const held = heldAnswers();
    installFakeShopos({ "items.listRows": held.answer });
    const { result } = renderHook(() =>
      useItemRows({ tile: "allActive", query: "", view: "flat" }),
    );
    await waitFor(() => expect(held.pending).toHaveLength(1));
    await act(async () =>
      held.pending[0]!.resolve({ rows: [ANCHOR_SWITCH], total: 41, itemTotal: 44 }),
    );

    act(() => result.current.reload());
    await waitFor(() => expect(held.pending).toHaveLength(2));
    await act(async () => held.pending[1]!.reject(new Error("Database busy")));

    expect(result.current.rows).toEqual([]);
    expect(result.current.total).toBe(0);
    expect(result.current.itemTotal).toBe(0);
  });
});
