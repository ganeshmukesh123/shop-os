import { act, renderHook, waitFor } from "@testing-library/react";
import { installFakeShopos } from "../../../../../../tests/helpers/fakeShopos";
import { useItemCounts } from "./useItemCounts";

const COUNTS = { allActive: 214, needsCorrection: 3, families: 18, inactive: 7 };

describe("useItemCounts (spec 021 T008)", () => {
  it("loads the four counts", async () => {
    installFakeShopos({ "items.counts": () => COUNTS });

    const { result } = renderHook(() => useItemCounts());

    expect(result.current.counts).toBeNull();
    await waitFor(() => expect(result.current.counts).toEqual(COUNTS));
  });

  it("asks again on reload", async () => {
    const fake = installFakeShopos({ "items.counts": () => COUNTS });
    const { result } = renderHook(() => useItemCounts());
    await waitFor(() => expect(result.current.counts).toEqual(COUNTS));

    act(() => result.current.reload());

    await waitFor(() =>
      expect(fake.calls.filter((sent) => sent.commandName === "items.counts")).toHaveLength(2),
    );
  });

  it("shows no counts when the command fails", async () => {
    const fake = installFakeShopos({});

    const { result } = renderHook(() => useItemCounts());

    await waitFor(() => expect(fake.calls).toHaveLength(1));
    expect(result.current.counts).toBeNull();
  });
});
