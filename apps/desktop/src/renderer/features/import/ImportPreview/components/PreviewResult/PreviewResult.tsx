import { Checkbox, Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ImportErrors } from "../ImportErrors";
import { ItemChecks } from "../ItemChecks";
import type { IPreviewResultProps } from "./types";
import { PREVIEW_RESULT_TEST_IDS as TEST_IDS } from "./constants";

/** What the file would add, its problems, and the choice to leave error rows out (T080). */
export function PreviewResult({ result, isExcluded, onExclude }: IPreviewResultProps) {
  const text = uiText.importFile;
  const ready =
    result.kind === "items"
      ? fillText(text.rowsOk, { count: result.preview.rowsOk })
      : fillText(text.shadesOk, { count: result.preview.shadesOk });
  return (
    <Flex direction="column" gap="3">
      <Text data-testid={TEST_IDS.readyText} size="4" weight="bold">
        {ready}
      </Text>
      <ImportErrors errors={result.preview.errors} />
      {result.kind === "items" && <ItemChecks preview={result.preview} />}
      {result.kind === "shades" && (
        <Text data-testid={TEST_IDS.summaryText}>
          {fillText(text.shadePlan, {
            unchanged: result.preview.unchanged,
            versions: result.preview.newVersions,
            shades: result.preview.newShades,
          })}
        </Text>
      )}
      {result.preview.errors.length > 0 && (
        <Text as="label" size="2">
          <Flex gap="2" align="center">
            <Checkbox
              data-testid={TEST_IDS.leaveOutErrorsCheckbox}
              checked={isExcluded}
              onCheckedChange={(checked) => onExclude(checked === true)}
            />
            {text.excludeErrors}
          </Flex>
        </Text>
      )}
    </Flex>
  );
}
