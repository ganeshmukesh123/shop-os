import { act, renderHook, waitFor } from "@testing-library/react";
import type { IItemListItemRow } from "@shopos/core";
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
});
