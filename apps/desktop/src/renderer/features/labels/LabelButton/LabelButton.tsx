import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { LabelPrint } from "../LabelPrint";

/** "Labels" on the Items screen (spec 002 T081). */
export function LabelButton() {
  const toast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button size="3" variant="soft" color="gray" onClick={() => setIsOpen(true)}>
        {uiText.labels.open}
      </Button>
      {isOpen && (
        <LabelPrint
          onClose={() => setIsOpen(false)}
          onDone={(summary) => {
            setIsOpen(false);
            toast("success", summary);
          }}
        />
      )}
    </>
  );
}
