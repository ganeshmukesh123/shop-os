import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { NewFamilyDialog } from "./NewFamilyDialog";
import type { INewFamilyButtonProps } from "./types";

/** "New family" on the Items screen: opens the family form with the shop's lists (spec 002 US1). */
export function NewFamilyButton({ onSaved }: INewFamilyButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button size="3" variant="soft" onClick={() => setIsOpen(true)}>
        {uiText.family.open}
      </Button>
      {isOpen && (
        <NewFamilyDialog
          onClose={() => setIsOpen(false)}
          onSaved={(family) => {
            setIsOpen(false);
            onSaved(family);
          }}
        />
      )}
    </>
  );
}
