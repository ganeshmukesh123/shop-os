import { Box, Flex } from "@radix-ui/themes";
import { DIALOG_SCROLL_BODY_TEST_IDS as TEST_IDS } from "./constants";
import type { IDialogScrollBodyProps } from "./types";

/**
 * The part of a dialog that scrolls, between its title and its buttons, which stay in place
 * (owner, 2026-12-07). Outer Box owns scrolling so direct Flex children cannot flex-shrink and
 * collapse; inner Flex stacks parts in a column, `gap` apart. Dialog.Content takes
 * DIALOG_FIXED_ENDS_CLASS.
 */
export function DialogScrollBody({ children, gap }: IDialogScrollBodyProps) {
  return (
    <Box data-testid={TEST_IDS.body} className="shopos-dialog-body">
      <Flex direction="column" gap={gap}>
        {children}
      </Flex>
    </Box>
  );
}
