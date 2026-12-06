import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { DataIssuesDialog } from "./DataIssuesDialog";
import { DATA_ISSUES_BUTTON_TEST_IDS as TEST_IDS } from "./constants";

/** "Data issues" on the Items screen (spec 002 T052). */
export function DataIssuesButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        data-testid={TEST_IDS.openButton}
        size="3"
        variant="soft"
        color="gray"
        onClick={() => setIsOpen(true)}
      >
        {uiText.dataIssues.open}
      </Button>
      {isOpen && <DataIssuesDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}
