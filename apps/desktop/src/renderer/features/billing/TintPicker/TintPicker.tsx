import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Dialog } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { ChoiceList } from "./components/ChoiceList";
import { FormulaArea } from "./components/FormulaArea";
import { ShadeFinder } from "./components/ShadeFinder";
import { useTintPicker } from "./hooks/useTintPicker";
import { pickOf } from "./tintPick";
import type { ITintPickerProps } from "./types";
import { TINT_PICKER_TEST_IDS as TEST_IDS } from "./constants";

/** The tinting desk (spec 002 T064, FR-014): shade, can, the mix for the tinter, and its price. */
export function TintPicker(props: ITintPickerProps) {
  const { familyId, title, customerName = "", onAdd, onClose } = props;
  const text = uiText.bill.tintPicker;
  const desk = useTintPicker(familyId);
  const add = () => {
    const can = desk.packs.find((pack) => pack.id === desk.choice.packId);
    const chosen = pickOf(can, desk.choice.shade, desk.resolved);
    if (chosen) onAdd(chosen.item, chosen.pick);
  };
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} maxWidth="640px">
        <Dialog.Title>{fillText(text.title, { product: title })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DialogScrollBody gap="4">
          {desk.loadError && (
            <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
              {desk.loadError}
            </StatusMessage>
          )}
          <ShadeFinder
            search={desk.search}
            shadeId={desk.choice.shade?.id ?? ""}
            onChoose={(shadeId) => void desk.chooseShade(shadeId)}
          />
          <ChoiceList
            label={text.packs}
            choices={desk.packs.map((pack) => ({ id: pack.id, label: pack.displayName }))}
            value={desk.choice.packId}
            onChoose={(packId) => void desk.choose({ packId })}
          />
          <FormulaArea desk={desk} customerName={customerName} onAdd={add} />
        </DialogScrollBody>
      </Dialog.Content>
    </Dialog.Root>
  );
}
