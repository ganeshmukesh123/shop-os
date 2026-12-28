import { act, renderHook, waitFor } from "@testing-library/react";
import type { IItemCounts } from "@shopos/core";
import { installFakeShopos } from "../../../../../../tests/helpers/fakeShopos";
import { useItemCounts } from "./useItemCounts";

const COUNTS = { allActive: 214, needsCorrection: 3, families: 18, inactive: 7 };
const OLDER_COUNTS = { allActive: 213, needsCorrection: 4, families: 18, inactive: 8 };

/** One answer per call, held back until the test settles it. */
function heldAnswers() {
  const pending: { resolve: (answer: IItemCounts) => void; reject: (failure: Error) => void }[] =
    [];
  const answer = () =>
    new Promise<IItemCounts>((resolve, reject) => {
      pending.push({ resolve, reject });
    });
  return { pending, answer };
}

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

  it("keeps the newer counts when the older answer arrives last", async () => {
    const held = heldAnswers();
    installFakeShopos({ "items.counts": held.answer });
    const { result } = renderHook(() => useItemCounts());
    await waitFor(() => expect(held.pending).toHaveLength(1));

    act(() => result.current.reload());
    await waitFor(() => expect(held.pending).toHaveLength(2));
    await act(async () => held.pending[1]!.resolve(COUNTS));
    await act(async () => held.pending[0]!.resolve(OLDER_COUNTS));

    expect(result.current.counts).toEqual(COUNTS);
  });

  it("keeps the newer counts when the older request fails last", async () => {
    const held = heldAnswers();
    installFakeShopos({ "items.counts": held.answer });
    const { result } = renderHook(() => useItemCounts());
    await waitFor(() => expect(held.pending).toHaveLength(1));

    act(() => result.current.reload());
    await waitFor(() => expect(held.pending).toHaveLength(2));
    await act(async () => held.pending[1]!.resolve(COUNTS));
    await act(async () => held.pending[0]!.reject(new Error("Database busy")));

    expect(result.current.counts).toEqual(COUNTS);
  });
});
