import { StrictMode, useRef, useState } from "react";
import { Dialog, DropdownMenu } from "@radix-ui/themes";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { rememberReturnFocus, useReturnFocus } from "./useReturnFocus";

function OpenedDialog({ onClose = () => {}, autoFocus = false }) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content onCloseAutoFocus={returnFocus}>
        <Dialog.Title>History</Dialog.Title>
        <Dialog.Description>10 pcs</Dialog.Description>
        {autoFocus && <input aria-label="Qty" autoFocus />}
        <button onClick={onClose}>Save</button>
      </Dialog.Content>
    </Dialog.Root>
  );
}
function CellWithDialog({ autoFocus = false, hideCell = false }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {(isOpen === false || hideCell === false) && (
        <button onKeyDown={(event) => event.key === "a" && setIsOpen(true)}>0.5 in 6 kg</button>
      )}
      {isOpen && <OpenedDialog autoFocus={autoFocus} onClose={() => setIsOpen(false)} />}
    </>
  );
}
function MenuWithDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const cellRef = useRef<HTMLButtonElement>(null);
  const openHistory = () => {
    rememberReturnFocus(cellRef.current);
    setIsOpen(true);
  };
  return (
    <>
      <button ref={cellRef}>APX1 1 L</button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <button>More actions</button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={openHistory}>History</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      {isOpen && <OpenedDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}
const pressAThenSave = async (cell: HTMLElement) => {
  cell.focus();
  await userEvent.keyboard("a");
  await userEvent.click(await screen.findByRole("button", { name: "Save" }));
};

describe("useReturnFocus (spec 021 FR-012)", () => {
  it("puts focus back on the opener, not an expired recorded target, with or without autoFocus", async () => {
    const staleButton = document.body.appendChild(document.createElement("button"));
    rememberReturnFocus(staleButton);
    await new Promise((resolve) => setTimeout(resolve, 5));
    for (const autoFocus of [false, true]) {
      const view = renderWithTheme(<CellWithDialog autoFocus={autoFocus} />);
      const cell = screen.getByRole("button", { name: "0.5 in 6 kg" });
      await pressAThenSave(cell);
      await vi.waitFor(() => expect(document.activeElement).toBe(cell));
      view.unmount();
    }
    staleButton.remove();
  });

  it("returns focus to the recorded cell on '⋯ → History → Esc', also under StrictMode", async () => {
    const strictMenu = <StrictMode>{<MenuWithDialog />}</StrictMode>;
    for (const menu of [<MenuWithDialog key="plain" />, strictMenu]) {
      const view = renderWithTheme(menu);
      await userEvent.click(screen.getByRole("button", { name: "More actions" }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "History" }));
      expect(await screen.findByRole("dialog")).toBeTruthy();
      await userEvent.keyboard("{Escape}");
      const cell = screen.getByRole("button", { name: "APX1 1 L" });
      await vi.waitFor(() => expect(document.activeElement).toBe(cell));
      view.unmount();
    }
  });

  it("closes cleanly when the opener has unmounted", async () => {
    renderWithTheme(<CellWithDialog hideCell />);
    await pressAThenSave(screen.getByRole("button", { name: "0.5 in 6 kg" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
