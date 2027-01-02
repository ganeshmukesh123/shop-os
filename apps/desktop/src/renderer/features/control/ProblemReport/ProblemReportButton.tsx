import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { PROBLEM_REPORT_TEST_IDS as TEST_IDS } from "./constants";
import { ProblemReportDialog } from "./ProblemReportDialog";

export interface IProblemReportButtonProps {
  screen: string;
}

export function ProblemReportButton({ screen }: IProblemReportButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="1"
        variant="soft"
        color="gray"
        data-testid={TEST_IDS.openButton}
        onClick={() => setOpen(true)}
      >
        {uiText.controlAdmin.problemReport.button}
      </Button>
      <ProblemReportDialog open={open} screen={screen} onOpenChange={setOpen} />
    </>
  );
}
