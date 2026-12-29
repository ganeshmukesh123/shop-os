import { SEARCH_NAME_KINDS, SEARCH_NAME_LANGUAGES } from "@shopos/core";
import { Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { NEW_NAME_DEFAULTS } from "../../constants";
import { AddEntry } from "../AddEntry";
import { CodeRow } from "../CodeRow";
import { InlineSelect } from "../InlineSelect";
import { SEARCH_NAME_LIST_TEST_IDS as TEST_IDS } from "./constants";
import type { IEditedName, ISearchNameListProps } from "./types";

const sameName = (first: string, second: string) => first.toLowerCase() === second.toLowerCase();

const LANGUAGE_OPTIONS = SEARCH_NAME_LANGUAGES.map((value) => ({
  value,
  label: uiText.names.languages[value],
}));

const KIND_OPTIONS = SEARCH_NAME_KINDS.map((value) => ({
  value,
  label: uiText.names.kinds[value],
}));

const replaceName = (
  names: readonly IEditedName[],
  target: IEditedName,
  patch: Partial<IEditedName>,
) => names.map((entry) => (entry === target ? { ...entry, ...patch } : entry));

interface ISearchNameControlsProps {
  searchName: IEditedName;
  isDisabled: boolean;
  onPatch: (patch: Partial<IEditedName>) => void;
}

function SearchNameControls({ searchName, isDisabled, onPatch }: ISearchNameControlsProps) {
  const text = uiText.names;
  return (
    <Flex gap="2" align="center">
      <InlineSelect
        testIds={{ select: TEST_IDS.languageSelect, option: TEST_IDS.languageOption }}
        label={fillText(text.languageFor, { value: searchName.name })}
        value={searchName.language}
        options={LANGUAGE_OPTIONS}
        isDisabled={isDisabled}
        onChange={(language) => onPatch({ language })}
      />
      <InlineSelect
        testIds={{ select: TEST_IDS.kindSelect, option: TEST_IDS.kindOption }}
        label={fillText(text.kindFor, { value: searchName.name })}
        value={searchName.kind}
        options={KIND_OPTIONS}
        isDisabled={isDisabled}
        onChange={(kind) => onPatch({ kind })}
      />
    </Flex>
  );
}

/** The item's search names, each with language and kind pickers, plus a box to add one (T049). */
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
          controls={
            <SearchNameControls
              searchName={searchName}
              isDisabled={isDisabled}
              onPatch={(patch) => onChange(replaceName(names, searchName, patch))}
            />
          }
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
