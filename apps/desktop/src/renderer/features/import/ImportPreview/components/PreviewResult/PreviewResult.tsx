import { Checkbox, Flex, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ImportErrors } from "../ImportErrors";
import { ItemChecks } from "../ItemChecks";
import type { IPreviewResultProps } from "./types";

/** What the file would add, its problems, and the choice to leave error rows out (T080). */
export function PreviewResult({ result, isExcluded, onExclude }: IPreviewResultProps) {
  const text = uiText.importFile;
  const ready =
    result.kind === "items"
      ? text.rowsOk.replace("{count}", String(result.preview.rowsOk))
      : text.shadesOk.replace("{count}", String(result.preview.shadesOk));
  return (
    <Flex direction="column" gap="3">
      <Text size="4" weight="bold">
        {ready}
      </Text>
      <ImportErrors errors={result.preview.errors} />
      {result.kind === "items" && <ItemChecks preview={result.preview} />}
      {result.kind === "shades" && (
        <Text>
          {text.shadePlan
            .replace("{unchanged}", String(result.preview.unchanged))
            .replace("{versions}", String(result.preview.newVersions))
            .replace("{shades}", String(result.preview.newShades))}
        </Text>
      )}
      {result.preview.errors.length > 0 && (
        <Text as="label" size="2">
          <Flex gap="2" align="center">
            <Checkbox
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
