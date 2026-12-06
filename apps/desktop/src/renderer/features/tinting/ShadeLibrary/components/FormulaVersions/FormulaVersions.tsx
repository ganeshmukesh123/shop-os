import { Flex, Text } from "@radix-ui/themes";
import { businessDateOf, tintMixText, type ITintFormulaVersion } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { SHOP_TIME_ZONE } from "../../../../../shared/constants/shopTimeZone";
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
  const lineOf = (formula: ITintFormulaVersion) =>
    [
      text.versionLine
        .replace("{base}", formula.baseName)
        .replace("{version}", String(formula.version)),
      isCurrent(formula, formulas) ? `(${text.current})` : "",
      `: ${tintMixText(formula.lines)},`,
      text.savedOn.replace("{date}", businessDateOf(formula.createdAt, SHOP_TIME_ZONE)),
    ].join(" ");
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{text.versionsTitle.replace("{shade}", shade.shadeName)}</Text>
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
