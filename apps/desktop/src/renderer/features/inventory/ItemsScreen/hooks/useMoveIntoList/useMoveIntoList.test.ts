import { createElement as el } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItemListFamilyRow, IItemListRow } from "@shopos/core";
import { useMoveIntoList } from "./useMoveIntoList";

const APEX = { kind: "family", familyId: "apex", matchedVariantId: "apx2-4" } as IItemListFamilyRow;
function Harness({ rows, openAt }: { rows: readonly IItemListRow[]; openAt: () => void }) {
  const { listRef, moveIntoList } = useMoveIntoList(rows, openAt);
  const tbody = el("tbody", null, el("tr", null, el("td", null, el("button", null, "Row 1"))));
  const btn = el("button", { onClick: moveIntoList }, "Move");
  return el("div", null, btn, el("div", { ref: listRef }, el("table", null, tbody)));
}

describe("useMoveIntoList (spec 021 SC-004)", () => {
  it("opens matched family on each ↓, focuses tbody button otherwise, ignores empty list", async () => {
    const openAt = vi.fn();
    const move = () => userEvent.click(screen.getByRole("button", { name: "Move" }));
    const run = (rows: readonly IItemListRow[]) => render(el(Harness, { rows, openAt }));
    const first = run([APEX]);
    await move();
    await move();
    expect(openAt).toHaveBeenCalledTimes(2);
    expect(openAt).toHaveBeenLastCalledWith("apex", "apx2-4");
    first.unmount();
    const second = run([{ ...APEX, matchedVariantId: null }]);
    await move();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Row 1" }));
    second.unmount();
    run([]);
    await move();
    expect(openAt).toHaveBeenCalledTimes(2);
  });
});
