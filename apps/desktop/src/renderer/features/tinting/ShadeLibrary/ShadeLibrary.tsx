import { useState } from "react";
import { Flex, Text, TextField } from "@radix-ui/themes";
import type { ITintShade } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useShadeSearch } from "../../../shared/hooks/useShadeSearch";
import { uiText } from "../../../shared/text/strings";
import { FormulaVersions } from "./components/FormulaVersions";
import { ShadeTable } from "./components/ShadeTable";
import { SHADE_LIBRARY_TEST_IDS as TEST_IDS } from "./constants";

/** The library and custom shades, found by name or code (spec 002 T066). */
export function ShadeLibrary() {
  const text = uiText.tinting.shades;
  const search = useShadeSearch();
  const [chosen, setChosen] = useState<ITintShade | null>(null);
  return (
    <Flex direction="column" gap="3" pt="3">
      <Text as="label" size="2" weight="medium">
        {text.find}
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
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={uiText.tinting.errorLabel}
        >
          {search.error}
        </StatusMessage>
      )}
      {search.isNoMatch && <Text color="gray">{text.none}</Text>}
      {search.shades.length > 0 && <ShadeTable shades={search.shades} onVersions={setChosen} />}
      {chosen && <FormulaVersions key={chosen.id} shade={chosen} />}
    </Flex>
  );
}
