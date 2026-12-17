import { useRef, useState } from "react";
import { Dialog, DropdownMenu } from "@radix-ui/themes";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { rememberReturnFocus, useReturnFocus } from "./useReturnFocus";

interface IDialogProps {
  onClose: () => void;
  autoFocus?: boolean;
}
function OpenedDialog({ onClose, autoFocus = false }: IDialogProps) {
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openHistory = () => {
    rememberReturnFocus(triggerRef.current);
    setIsOpen(true);
  };
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <button ref={triggerRef}>More actions</button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={openHistory}>History</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      {isOpen && <OpenedDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}

describe("useReturnFocus (spec 021 FR-012)", () => {
  it("puts focus back on the cell that opened the dialog, with or without autoFocus", async () => {
    for (const autoFocus of [false, true]) {
      const view = renderWithTheme(<CellWithDialog autoFocus={autoFocus} />);
      const cell = screen.getByRole("button", { name: "0.5 in 6 kg" });
      cell.focus();
      await userEvent.keyboard("a");
      await userEvent.click(await screen.findByRole("button", { name: "Save" }));
      await vi.waitFor(() => expect(document.activeElement).toBe(cell));
      view.unmount();
    }
  });

  it("returns focus to ⋯ on '⋯ → History → Esc' after the menu item unmounts", async () => {
    renderWithTheme(<MenuWithDialog />);
    const trigger = screen.getByRole("button", { name: "More actions" });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("menuitem", { name: "History" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("falls back cleanly when the opener unmounts, and expires an unused recorded target", async () => {
    rememberReturnFocus(document.createElement("button"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    renderWithTheme(<CellWithDialog hideCell />);
    screen.getByRole("button", { name: "0.5 in 6 kg" }).focus();
    await userEvent.keyboard("a");
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
