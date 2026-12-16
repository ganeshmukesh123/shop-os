import { act, renderHook, waitFor } from "@testing-library/react";
import type { IFamilyGrid } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { useFamilyGrid } from "./useFamilyGrid";

const HALF_4KG = buildItem({ id: "half-4", name: "PVC Pipe 0.5 in 4 kg", stockMilli: 10_000 });

const PIPE_GRID: IFamilyGrid = {
  axisKeys: ["size", "class"],
  tabs: [
    {
      tabAxes: {},
      rowValues: ["0.5 in"],
      columnValues: ["4 kg"],
      cells: [
        [
          {
            variantId: HALF_4KG.id,
            stockMilli: HALF_4KG.stockMilli,
            pricePaise: HALF_4KG.pricePaise,
            isActive: true,
          },
        ],
      ],
    },
  ],
  items: [HALF_4KG],
};

describe("useFamilyGrid", () => {
  it("loads families.grid for the requested family", async () => {
    const fakeShopos = installFakeShopos({ "families.grid": () => PIPE_GRID });

    const { result } = renderHook(() => useFamilyGrid("pipe-family"));

    expect(result.current).toEqual({ grid: null, error: null });
    await waitFor(() => expect(result.current).toEqual({ grid: PIPE_GRID, error: null }));
    expect(fakeShopos.calls).toEqual([
      { commandName: "families.grid", input: { familyId: "pipe-family" } },
    ]);
  });

  it("records the error message when families.grid fails", async () => {
    installFakeShopos({
      "families.grid": () => {
        throw new Error("Family was not found.");
      },
    });

    const { result } = renderHook(() => useFamilyGrid("missing-family"));

    await waitFor(() =>
      expect(result.current).toEqual({ grid: null, error: "Family was not found." }),
    );
  });

  it("ignores a late response or failure after unmount", async () => {
    let resolveGrid!: (loadedGrid: IFamilyGrid) => void;
    installFakeShopos({
      "families.grid": () =>
        new Promise<IFamilyGrid>((resolve) => {
          resolveGrid = resolve;
        }),
    });
    const firstRender = renderHook(() => useFamilyGrid("pipe-family"));
    firstRender.unmount();

    await act(async () => {
      resolveGrid(PIPE_GRID);
    });

    expect(firstRender.result.current).toEqual({ grid: null, error: null });

    let rejectGrid!: (reason: Error) => void;
    installFakeShopos({
      "families.grid": () =>
        new Promise<IFamilyGrid>((_resolve, reject) => {
          rejectGrid = reject;
        }),
    });
    const secondRender = renderHook(() => useFamilyGrid("pipe-family"));
    secondRender.unmount();

    await act(async () => {
      rejectGrid(new Error("Family was not found."));
    });

    expect(secondRender.result.current).toEqual({ grid: null, error: null });
  });
});
