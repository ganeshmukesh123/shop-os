import { Table, Text } from "@radix-ui/themes";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "../../constants";
import type { INameCellProps } from "../../types";
import { ProblemText } from "../ProblemText";

/** The item's name, a grey note under it ("will be inactive") and the row's problem. */
export function NameCell({ name, note, problem, activeProblem, activeErrorId }: INameCellProps) {
  return (
    <Table.RowHeaderCell>
      <Text size="2">{name}</Text>
      {note !== undefined && (
        <Text as="div" data-testid={TEST_IDS.inactiveText} size="1" color="gray">
          {note}
        </Text>
      )}
      <ProblemText problem={activeProblem} id={activeErrorId} />
      <ProblemText problem={problem} />
    </Table.RowHeaderCell>
  );
}
