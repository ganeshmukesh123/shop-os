import { createElement, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { fireEvent, render, renderHook } from "@testing-library/react";
import { useEscapeToToggle } from "./useEscapeToToggle";

function EscapeHarness() {
  const { toggleRef, returnOnEscape } = useEscapeToToggle();
  return createElement(
    "div",
    null,
    createElement("button", { ref: toggleRef, type: "button" }, "Open"),
    createElement(
      "div",
      { "data-testid": "grid", onKeyDown: returnOnEscape },
      createElement("button", { type: "button" }, "APX2 4 L"),
    ),
  );
}

function createEscapeEvent(
  currentTarget: HTMLElement,
  target: HTMLElement,
  options: { key?: string; isDefaultPrevented?: boolean } = {},
): ReactKeyboardEvent<HTMLElement> {
  return {
    key: options.key ?? "Escape",
    defaultPrevented: options.isDefaultPrevented ?? false,
    currentTarget,
    target,
  } as unknown as ReactKeyboardEvent<HTMLElement>;
}

describe("useEscapeToToggle (spec 021 FR-012)", () => {
  it("focuses the toggle button on an unhandled Escape inside the grid container", () => {
    const { getByRole } = render(createElement(EscapeHarness));
    const toggle = getByRole("button", { name: "Open" });
    const cell = getByRole("button", { name: "APX2 4 L" });
    cell.focus();

    fireEvent.keyDown(cell, { key: "Escape" });

    expect(document.activeElement).toBe(toggle);
  });

  it("ignores non-Escape keys, already-handled Escapes, and portaled targets outside the grid", () => {
    const { getByRole } = render(createElement(EscapeHarness));
    const cell = getByRole("button", { name: "APX2 4 L" });
    cell.focus();

    fireEvent.keyDown(cell, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell);

    const handledFirst = (nativeEvent: Event) => nativeEvent.preventDefault();
    cell.addEventListener("keydown", handledFirst);
    fireEvent.keyDown(cell, { key: "Escape" });
    expect(document.activeElement).toBe(cell);
    cell.removeEventListener("keydown", handledFirst);

    const grid = document.querySelector<HTMLElement>("[data-testid=grid]")!;
    const portaledItem = document.createElement("button");
    document.body.append(portaledItem);
    portaledItem.focus();
    const { result } = renderHook(() => useEscapeToToggle());

    result.current.returnOnEscape(createEscapeEvent(grid, portaledItem));

    expect(document.activeElement).toBe(portaledItem);
  });

  it("does not throw when toggleRef is not attached", () => {
    document.body.innerHTML = `<div id="grid"><button id="cell" type="button">APX2 4 L</button></div>`;
    const grid = document.querySelector<HTMLElement>("#grid")!;
    const cell = document.querySelector<HTMLElement>("#cell")!;
    const { result } = renderHook(() => useEscapeToToggle());

    expect(() => result.current.returnOnEscape(createEscapeEvent(grid, cell))).not.toThrow();
  });
});
