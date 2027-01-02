import { Button, Flex, SegmentedControl } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { TintDeskMode } from "./types";

/** Plain can / Tinted can / Tint only segmented mode selector. */
export function DeskModeSelector(props: {
  mode: TintDeskMode;
  onChange: (mode: TintDeskMode) => void;
}) {
  const text = uiText.bill.tintDesk.modes;
  return (
    <SegmentedControl.Root
      data-testid={TEST_IDS.modeControl}
      value={props.mode}
      onValueChange={(value) => props.onChange(value as TintDeskMode)}
    >
      <SegmentedControl.Item data-testid={TEST_IDS.modePlain} value="plain">
        {text.plain}
      </SegmentedControl.Item>
      <SegmentedControl.Item data-testid={TEST_IDS.modeTinted} value="tinted">
        {text.tinted}
      </SegmentedControl.Item>
      <SegmentedControl.Item data-testid={TEST_IDS.modeTintOnly} value="tint_only">
        {text.tintOnly}
      </SegmentedControl.Item>
    </SegmentedControl.Root>
  );
}

function FormulaLinkButton(props: { onOpenFormula?: () => void }) {
  return (
    <Flex gap="2">
      {props.onOpenFormula && (
        <Button
          data-testid={TEST_IDS.mixByFormulaButton}
          type="button"
          variant="soft"
          color="gray"
          onClick={props.onOpenFormula}
        >
          {uiText.bill.tintDesk.mixByFormula}
        </Button>
      )}
    </Flex>
  );
}

/** Footer buttons for TintDesk: optional Mix by formula, Cancel, and Add to bill. */
export function DeskFooterActions(props: {
  canSubmit: boolean;
  onClose: () => void;
  onOpenFormula?: () => void;
  onSubmit: () => void;
}) {
  const text = uiText.bill.tintDesk;
  return (
    <Flex gap="2" justify="between" mt="3">
      <FormulaLinkButton onOpenFormula={props.onOpenFormula} />
      <Flex gap="2">
        <Button
          data-testid={TEST_IDS.cancelButton}
          type="button"
          variant="soft"
          color="gray"
          onClick={props.onClose}
        >
          {text.cancel}
        </Button>
        <Button
          data-testid={TEST_IDS.addToBillButton}
          type="button"
          disabled={!props.canSubmit}
          onClick={props.onSubmit}
        >
          {text.addToBill}
        </Button>
      </Flex>
    </Flex>
  );
}
