import { Dialog } from "@radix-ui/themes";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { useReturnFocus } from "./useReturnFocus";

/** Spec 021 FR-012: a dialog opened by a key, with no trigger, gives the focus back on close. */
function OpenedDialog({ onClose }: { onClose: () => void }) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content onCloseAutoFocus={returnFocus}>
        <Dialog.Title>Adjust stock</Dialog.Title>
        <Dialog.Description>Current stock: 10 pcs</Dialog.Description>
        <button onClick={onClose}>Save</button>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function CellWithDialog() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button onKeyDown={(keyboardEvent) => keyboardEvent.key === "a" && setIsOpen(true)}>
        0.5 in 6 kg
      </button>
      {isOpen && <OpenedDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}

describe("useReturnFocus", () => {
  it("puts the focus back on the cell that opened the dialog", async () => {
    renderWithTheme(<CellWithDialog />);
    const cell = screen.getByRole("button", { name: "0.5 in 6 kg" });
    cell.focus();

    await userEvent.keyboard("a");
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(document.activeElement).toBe(cell));
  });
});
