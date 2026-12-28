import { Box } from "@radix-ui/themes";
import type { ReactNode } from "react";
import { DIALOG_SCROLL_BODY_TEST_IDS as TEST_IDS } from "./constants";

/**
 * The part of a long dialog that scrolls, between its title and its buttons, which stay in place
 * (owner, 2026-12-07). The dialog's Dialog.Content takes DIALOG_FIXED_ENDS_CLASS.
 */
export function DialogScrollBody({ children }: { children: ReactNode }) {
  return (
    <Box data-testid={TEST_IDS.body} className="shopos-dialog-body">
      {children}
    </Box>
  );
}
