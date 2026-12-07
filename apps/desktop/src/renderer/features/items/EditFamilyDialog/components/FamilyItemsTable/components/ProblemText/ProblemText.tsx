import { Text } from "@radix-ui/themes";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "../../constants";
import type { IProblemTextProps } from "../../types";

/** A row's problem in words, under the field it is about; nothing when there is none. */
export function ProblemText({ problem }: IProblemTextProps) {
  return (
    problem !== undefined && (
      <Text as="div" data-testid={TEST_IDS.rowErrorText} size="1" color="red" role="alert">
        {problem}
      </Text>
    )
  );
}
