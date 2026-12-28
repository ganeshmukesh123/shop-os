import { Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { NEW_NAME_DEFAULTS } from "../../constants";
import { AddEntry } from "../AddEntry";
import { CodeRow } from "../CodeRow";
import type { ISearchNameListProps } from "./types";

const sameName = (first: string, second: string) => first.toLowerCase() === second.toLowerCase();

/** The item's search names, each with its language and kind, plus a box to add one (T049). */
export function SearchNameList({ names, isDisabled, onChange }: ISearchNameListProps) {
  const text = uiText.names;
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{text.searchNames}</Text>
      {names.length === 0 && <Text color="gray">{text.none}</Text>}
      {names.map((searchName) => (
        <CodeRow
          key={searchName.name.toLowerCase()}
          value={searchName.name}
          detail={`${text.languages[searchName.language]}, ${text.kinds[searchName.kind]}`}
          isDisabled={isDisabled}
          onRemove={() => onChange(names.filter((other) => other !== searchName))}
        />
      ))}
      <AddEntry
        boxLabel={text.newName}
        boxPlaceholder={uiText.placeholders.names.searchName}
        buttonLabel={text.addName}
        isDisabled={isDisabled}
        isListed={(name) => names.some((searchName) => sameName(searchName.name, name))}
        duplicateText={(name) => fillText(text.duplicateName, { value: name })}
        onAdd={(name) => onChange([...names, { name, ...NEW_NAME_DEFAULTS }])}
      />
    </Flex>
  );
}
