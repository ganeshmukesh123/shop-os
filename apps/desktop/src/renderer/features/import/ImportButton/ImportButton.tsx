import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { ImportPreview } from "../ImportPreview";
import type { IImportButtonProps } from "./types";

/** "Import" on the Items screen (spec 002 T080). */
export function ImportButton({ onImported }: IImportButtonProps) {
  const toast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button size="3" variant="soft" color="gray" onClick={() => setIsOpen(true)}>
        {uiText.importFile.open}
      </Button>
      {isOpen && (
        <ImportPreview
          onClose={() => setIsOpen(false)}
          onDone={(summary) => {
            setIsOpen(false);
            toast("success", summary);
            onImported();
          }}
        />
      )}
    </>
  );
}
