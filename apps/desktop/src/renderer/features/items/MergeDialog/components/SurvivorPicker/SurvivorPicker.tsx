import { Flex, RadioGroup, Text, TextField } from "@radix-ui/themes";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import type { ISurvivorPickerProps } from "./types";
import { SURVIVOR_PICKER_TEST_IDS as TEST_IDS } from "./constants";

/** Search for the item to keep and choose it (spec 002 T051). Pure: the hook does the search. */
export function SurvivorPicker({
  query,
  matches,
  survivorId,
  isInvalid = false,
  errorId = "",
  onQuery,
  onChoose,
}: ISurvivorPickerProps) {
  const text = uiText.merge;
  const isSearchInvalid = isInvalid && matches.length === 0;
  const isGroupInvalid = isInvalid && matches.length > 0;
  return (
    <Flex direction="column" gap="2">
      <Text as="label" size="2" weight="medium">
        {text.findSurvivor}
        <TextField.Root
          data-testid={TEST_IDS.searchInput}
          mt="1"
          size="3"
          value={query}
          placeholder={uiText.placeholders.merge.survivor}
          {...invalidFieldProps(isSearchInvalid, errorId)}
          onChange={(event) => onQuery(event.target.value)}
        />
      </Text>
      {query !== "" && matches.length === 0 && <Text color="gray">{text.noMatches}</Text>}
      {matches.length > 0 && (
        <RadioGroup.Root
          data-testid={TEST_IDS.radioGroup}
          aria-label={text.survivorLabel}
          value={survivorId}
          {...invalidFieldProps(isGroupInvalid, errorId)}
          onValueChange={onChoose}
        >
          {matches.map((match) => (
            <RadioGroup.Item data-testid={TEST_IDS.itemOption} key={match.id} value={match.id}>
              {match.name}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      )}
    </Flex>
  );
}
