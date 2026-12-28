import { Flex, Text } from "@radix-ui/themes";
import { businessDateOf, tintMixText, type ITintFormulaVersion } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { useShopTimeZone } from "../../../../../shared/hooks/useShopTimeZone";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { useFormulaVersions } from "../../hooks/useFormulaVersions";
import type { IFormulaVersionsProps } from "./types";
import { FORMULA_VERSIONS_TEST_IDS as TEST_IDS } from "./constants";

/** The current version of each can is the highest one (research D11). */
const isCurrent = (formula: ITintFormulaVersion, all: readonly ITintFormulaVersion[]) =>
  !all.some(
    (other) => other.baseVariantId === formula.baseVariantId && other.version > formula.version,
  );

/** A shade's formula versions, newest first per can, the current one said in words (T096). */
export function FormulaVersions({ shade }: IFormulaVersionsProps) {
  const text = uiText.tinting.shades;
  const { formulas, error } = useFormulaVersions(shade.id);
  const timeZone = useShopTimeZone();
  const lineOf = (formula: ITintFormulaVersion) =>
    [
      fillText(text.versionLine, { base: formula.baseName, version: formula.version }),
      isCurrent(formula, formulas) ? `(${text.current})` : "",
      `: ${tintMixText(formula.lines)},`,
      fillText(text.savedOn, { date: businessDateOf(formula.createdAt, timeZone) }),
    ].join(" ");
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{fillText(text.versionsTitle, { shade: shade.shadeName })}</Text>
      {error && (
        <StatusMessage role="danger" label={uiText.tinting.errorLabel}>
          {error}
        </StatusMessage>
      )}
      {formulas.length === 0 && !error && <Text color="gray">{text.noVersions}</Text>}
      <ul>
        {formulas.map((formula) => (
          <li data-testid={TEST_IDS.versionItem} key={formula.id}>
            <Text>{lineOf(formula)}</Text>
          </li>
        ))}
      </ul>
    </Flex>
  );
}
