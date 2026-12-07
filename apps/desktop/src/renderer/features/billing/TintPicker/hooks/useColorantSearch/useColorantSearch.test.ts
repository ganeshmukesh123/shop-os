import { act, renderHook, waitFor } from "@testing-library/react";
import type { IItemSearchRow, IItem } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useColorantSearch } from "./useColorantSearch";

/** Spec 002 T064: the colorant list matches what is typed now, never an older keystroke. */
const colorantNamed = (name: string) => ({ id: name, name }) as unknown as IItem;

/** items.search answers only when the test says so, so replies can come back out of order. */
function installSlowSearch() {
  const replyByQuery = new Map<string, () => void>();
  const failByQuery = new Map<string, () => void>();
  installFakeShopos({
    "items.search": (input: { query: string }) =>
      new Promise<{ results: IItemSearchRow[] }>((resolve, reject) => {
        replyByQuery.set(input.query, () =>
          resolve({ results: [{ item: colorantNamed(input.query) } as unknown as IItemSearchRow] }),
        );
        failByQuery.set(input.query, () =>
          reject(
            Object.assign(new Error(`Search for ${input.query} failed`), { code: "INTERNAL" }),
          ),
        );
      }),
  });
  return { replyByQuery, failByQuery };
}

/** Types "b", then "blue", and waits until both searches are on their way. */
async function typeBThenBlue() {
  const slow = installSlowSearch();
  const hook = renderHook(() => useColorantSearch());
  act(() => hook.result.current.setQuery("b"));
  await waitFor(() => expect(slow.replyByQuery.has("b")).toBe(true));
  act(() => hook.result.current.setQuery("blue"));
  await waitFor(() => expect(slow.replyByQuery.has("blue")).toBe(true));
  return { ...slow, result: hook.result };
}

describe("useColorantSearch (spec 002 T064)", () => {
  it("keeps the answer for 'blue' when the answer for 'b' lands after it", async () => {
    const { replyByQuery, result } = await typeBThenBlue();

    await act(async () => replyByQuery.get("blue")!());
    await act(async () => replyByQuery.get("b")!());

    expect(result.current.matches.map((item) => item.name)).toEqual(["blue"]);
  });

  it("ignores a failure for 'b' that lands after 'blue' was typed", async () => {
    const { replyByQuery, failByQuery, result } = await typeBThenBlue();

    await act(async () => replyByQuery.get("blue")!());
    await act(async () => failByQuery.get("b")!());

    expect(result.current.matches.map((item) => item.name)).toEqual(["blue"]);
    expect(result.current.error).toBeNull();
  });

  it("shows nothing once the box is cleared, even when the old answer lands later", async () => {
    const { replyByQuery, result } = await typeBThenBlue();

    act(() => result.current.setQuery(""));
    await act(async () => replyByQuery.get("blue")!());

    expect(result.current.matches).toEqual([]);
  });
});
