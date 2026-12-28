import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { IFormulaProblemProps } from "./types";
import { FORMULA_PROBLEM_TEST_IDS as TEST_IDS } from "./constants";

/** "No formula for this pack" with Custom shade, or what else went wrong (spec 002 T064). */
export function FormulaProblem({ isNoFormula, message, onCustomShade }: IFormulaProblemProps) {
  const text = uiText.bill.tintPicker;
  return (
    <Flex direction="column" gap="3">
      <StatusMessage
        testId={TEST_IDS.problemMessage}
        role="warning"
        label={isNoFormula ? text.noFormulaLabel : text.errorLabel}
      >
        {isNoFormula ? text.noFormula : message}
      </StatusMessage>
      {isNoFormula && (
        <Flex>
          <Button
            data-testid={TEST_IDS.customShadeButton}
            size="3"
            variant="soft"
            onClick={onCustomShade}
          >
            {text.customShade}
          </Button>
        </Flex>
      )}
    </Flex>
  );
}
