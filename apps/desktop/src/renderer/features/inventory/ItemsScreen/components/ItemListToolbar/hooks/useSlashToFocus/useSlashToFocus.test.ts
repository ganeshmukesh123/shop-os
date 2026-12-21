import { renderHook } from "@testing-library/react";
import { useSlashToFocus } from "./useSlashToFocus";

/** Spec 021 FR-007: "/" moves the focus to the Items search, unless the key is meant elsewhere. */
function mountSearchField() {
  document.body.innerHTML = `
    <input aria-label="Search items" />
    <button>Adjust stock</button>
    <div role="dialog"><button>Save</button></div>
  `;
  const searchField = document.querySelector("input")!;
  renderHook(() => useSlashToFocus({ current: searchField }));
  return searchField;
}

function pressSlash(target: Element, init: KeyboardEventInit = {}) {
  const keyEvent = new KeyboardEvent("keydown", {
    key: "/",
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(keyEvent);
  return keyEvent;
}

describe("useSlashToFocus (spec 021 FR-007)", () => {
  it("moves the focus to the search from a button on the screen", () => {
    const searchField = mountSearchField();

    const keyEvent = pressSlash(document.querySelector("button")!);

    expect(document.activeElement).toBe(searchField);
    expect(keyEvent.defaultPrevented).toBe(true);
  });

  it("leaves '/' to a field that is being typed in", () => {
    const searchField = mountSearchField();
    searchField.focus();
    const otherField = document.createElement("textarea");
    document.body.append(otherField);

    const keyEvent = pressSlash(otherField);

    expect(keyEvent.defaultPrevented).toBe(false);
  });

  it("leaves '/' alone inside an open dialog, so the key is not lost behind it", () => {
    const searchField = mountSearchField();

    const keyEvent = pressSlash(document.querySelector("[role=dialog] button")!);

    expect(document.activeElement).not.toBe(searchField);
    expect(keyEvent.defaultPrevented).toBe(false);
  });

  it("leaves '/' alone when something else has already handled it", () => {
    const searchField = mountSearchField();
    const handledFirst = (keyEvent: Event) => keyEvent.preventDefault();
    document.body.addEventListener("keydown", handledFirst);

    pressSlash(document.querySelector("button")!);

    expect(document.activeElement).not.toBe(searchField);
    document.body.removeEventListener("keydown", handledFirst);
  });

  it.each([
    ["Ctrl+/", { ctrlKey: true }],
    ["Meta+/", { metaKey: true }],
    ["Alt+/", { altKey: true }],
  ])("leaves %s alone", (_label, modifier) => {
    const searchField = mountSearchField();

    const keyEvent = pressSlash(document.querySelector("button")!, modifier);

    expect(document.activeElement).not.toBe(searchField);
    expect(keyEvent.defaultPrevented).toBe(false);
  });

  it("leaves '/' to a select element and a contenteditable target", () => {
    const searchField = mountSearchField();
    const select = document.createElement("select");
    const editable = document.createElement("div");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    document.body.append(select, editable);

    const selectEvent = pressSlash(select);
    expect(document.activeElement).not.toBe(searchField);
    expect(selectEvent.defaultPrevented).toBe(false);

    const editableEvent = pressSlash(editable);
    expect(document.activeElement).not.toBe(searchField);
    expect(editableEvent.defaultPrevented).toBe(false);
  });

  it.each(["alertdialog", "menu", "listbox"])("leaves '/' alone inside an open %s", (role) => {
    const searchField = mountSearchField();
    const layer = document.createElement("div");
    layer.setAttribute("role", role);
    const item = document.createElement("button");
    layer.append(item);
    document.body.append(layer);

    const keyEvent = pressSlash(item);

    expect(document.activeElement).not.toBe(searchField);
    expect(keyEvent.defaultPrevented).toBe(false);
  });

  it("focuses the search when the event target is not an HTMLElement", () => {
    const searchField = mountSearchField();
    const keyEvent = new KeyboardEvent("keydown", {
      key: "/",
      bubbles: true,
      cancelable: true,
    });

    window.dispatchEvent(keyEvent);

    expect(document.activeElement).toBe(searchField);
    expect(keyEvent.defaultPrevented).toBe(true);
  });

  it("does not throw when fieldRef.current is null", () => {
    document.body.innerHTML = `<button>Adjust stock</button>`;
    renderHook(() => useSlashToFocus({ current: null }));

    const keyEvent = pressSlash(document.querySelector("button")!);

    expect(keyEvent.defaultPrevented).toBe(true);
  });
});
