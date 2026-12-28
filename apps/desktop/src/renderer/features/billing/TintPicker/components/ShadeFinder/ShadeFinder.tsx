import { Flex, Text, TextField } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { ChoiceList } from "../ChoiceList";
import type { IShadeFinderProps } from "./types";
import { SHADE_FINDER_TEST_IDS as TEST_IDS } from "./constants";

/** Type part of a shade's name or code and pick it (spec 002 T064). */
export function ShadeFinder({ search, shadeId, onChoose }: IShadeFinderProps) {
  const text = uiText.bill.tintPicker;
  return (
    <Flex direction="column" gap="2">
      <Text as="label" size="2" weight="medium">
        {text.findShade}
        <TextField.Root
          data-testid={TEST_IDS.searchInput}
          mt="1"
          size="3"
          value={search.query}
          placeholder={uiText.placeholders.tint.shade}
          onChange={(event) => search.setQuery(event.target.value)}
        />
      </Text>
      {search.error && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {search.error}
        </StatusMessage>
      )}
      <ChoiceList
        label={text.shades}
        choices={search.shades.map((shade) => ({
          id: shade.id,
          label: `${shade.shadeName} (${shade.shadeCode})`,
        }))}
        value={shadeId}
        emptyText={search.isNoMatch ? text.noShades : undefined}
        onChoose={onChoose}
      />
    </Flex>
  );
}
