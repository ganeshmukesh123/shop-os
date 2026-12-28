import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { moveFocusInGrid } from "./moveFocusInGrid";

/**
 * Spec 002 research D15 / spec 021 research D6: arrow keys move focus across stocked grid cells,
 * skipping empty combinations and stopping at the edges.
 */
function mountPipeGrid() {
  document.body.innerHTML = `
    <div id="grid">
      <button id="header-action" type="button">PVC Pipe</button>
      <button id="half-4kg" type="button" data-row="0" data-column="0"><span>0.5 in 4 kg</span></button>
      <button id="half-10kg" type="button" data-row="0" data-column="2">0.5 in 10 kg</button>
      <button id="one-4kg" type="button" data-row="1" data-column="0">1 in 4 kg</button>
      <button id="one-10kg" type="button" data-row="1" data-column="2">1 in 10 kg</button>
    </div>
  `;
  const grid = document.querySelector<HTMLElement>("#grid")!;
  grid.addEventListener("keydown", (nativeEvent) =>
    moveFocusInGrid(nativeEvent as unknown as ReactKeyboardEvent<HTMLElement>),
  );
  return {
    headerAction: document.querySelector<HTMLElement>("#header-action")!,
    half4kg: document.querySelector<HTMLElement>("#half-4kg")!,
    half4kgLabel: document.querySelector<HTMLElement>("#half-4kg span")!,
    half10kg: document.querySelector<HTMLElement>("#half-10kg")!,
    one4kg: document.querySelector<HTMLElement>("#one-4kg")!,
    one10kg: document.querySelector<HTMLElement>("#one-10kg")!,
  };
}

function pressKey(target: HTMLElement, key: string): KeyboardEvent {
  const keyEvent = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(keyEvent);
  return keyEvent;
}

describe("moveFocusInGrid", () => {
  it("moves focus in all four directions and skips empty combinations", () => {
    const cells = mountPipeGrid();
    cells.half4kg.focus();

    const rightEvent = pressKey(cells.half4kgLabel, "ArrowRight");
    expect(document.activeElement).toBe(cells.half10kg);
    expect(rightEvent.defaultPrevented).toBe(true);

    pressKey(cells.half10kg, "ArrowDown");
    expect(document.activeElement).toBe(cells.one10kg);

    pressKey(cells.one10kg, "ArrowLeft");
    expect(document.activeElement).toBe(cells.one4kg);

    pressKey(cells.one4kg, "ArrowUp");
    expect(document.activeElement).toBe(cells.half4kg);
  });

  it("keeps focus on the edge cell when an arrow points past the grid", () => {
    const cells = mountPipeGrid();
    cells.half4kg.focus();

    expect(pressKey(cells.half4kg, "ArrowUp").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells.half4kg);

    expect(pressKey(cells.half4kg, "ArrowLeft").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells.half4kg);

    cells.one10kg.focus();

    expect(pressKey(cells.one10kg, "ArrowDown").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells.one10kg);

    expect(pressKey(cells.one10kg, "ArrowRight").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells.one10kg);
  });

  it("leaves non-arrow keys and targets outside grid cells untouched", () => {
    const cells = mountPipeGrid();
    cells.half4kg.focus();

    const enterEvent = pressKey(cells.half4kg, "Enter");
    expect(enterEvent.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(cells.half4kg);

    cells.headerAction.focus();
    const outsideCellEvent = pressKey(cells.headerAction, "ArrowDown");
    expect(outsideCellEvent.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(cells.headerAction);
  });
});
