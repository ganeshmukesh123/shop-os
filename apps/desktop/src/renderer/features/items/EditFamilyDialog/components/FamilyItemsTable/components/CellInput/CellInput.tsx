import { Flex, TextField } from "@radix-ui/themes";
import type { ICellInputProps } from "../../types";
import { ProblemText } from "../ProblemText";

/** A field in a table cell, named for its row, with the row's problem under it (FR-017). */
export function CellInput({
  testId,
  label,
  value,
  problem,
  onChange,
  placeholder,
  maxLength,
}: ICellInputProps) {
  const hasProblem = problem !== undefined;
  return (
    <Flex direction="column" gap="1">
      <TextField.Root
        data-testid={testId}
        size="1"
        aria-label={label}
        aria-invalid={hasProblem}
        color={hasProblem ? "red" : undefined}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
      <ProblemText problem={problem} />
    </Flex>
  );
}
