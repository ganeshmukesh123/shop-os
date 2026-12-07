import { Button, Dialog, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { uiText } from "../../../shared/text/strings";
import { VariantPreview } from "../VariantPreview";
import { ValuesStep } from "./components/ValuesStep";
import { useAddVariants } from "./hooks/useAddVariants";
import type { IAddVariantsFormProps } from "./types";
import { ADD_VARIANTS_FORM_TEST_IDS as TEST_IDS } from "./constants";

/**
 * Add variants to an existing family (spec 002 T100, OD-10): add values to its attributes,
 * preview only the new combinations in the family form's grid, then save the ticked ones.
 */
export function AddVariantsForm({ familyId, onClose, onSaved }: IAddVariantsFormProps) {
  const form = useAddVariants(familyId, onSaved);
  const text = uiText.family;
  const hasAttributes = form.axisKeys.length > 0;
  const familyName = form.detail?.family.name ?? "";
  const unit = form.detail?.variants[0]?.baseUom ?? "";
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth="760px"
      >
        <Dialog.Title>{fillText(text.addVariants.title, { family: familyName })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.addVariants.description}
        </Dialog.Description>
        <DialogScrollBody>
          <Flex direction="column" gap="4">
            {form.detail && (
              <ValuesStep
                axisKeys={form.axisKeys}
                valuesText={form.valuesText}
                onChange={form.setValues}
                onPreview={() => void form.preview()}
              />
            )}
            {form.isNoneNew && (
              <StatusMessage
                testId={TEST_IDS.noneNewMessage}
                role="neutral"
                label={text.addVariants.noneNewLabel}
              >
                {text.addVariants.noneNew}
              </StatusMessage>
            )}
            <VariantPreview
              rows={form.rows}
              unit={unit}
              onToggle={form.toggleRow}
              onPrice={form.setRowPrice}
              onOpening={form.setRowOpening}
              onHsn={form.setRowHsn}
            />
            {form.errors.length > 0 && (
              <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
                {form.errors.join(" ")}
              </StatusMessage>
            )}
          </Flex>
        </DialogScrollBody>
        <Flex gap="3" justify="end" pt="4">
          <Button
            data-testid={TEST_IDS.closeButton}
            size="3"
            variant="soft"
            color="gray"
            onClick={onClose}
          >
            {uiText.common.close}
          </Button>
          {hasAttributes && (
            <Button
              data-testid={TEST_IDS.addVariantsButton}
              size="3"
              loading={form.isBusy}
              onClick={() => void form.save()}
            >
              {text.addVariants.save}
            </Button>
          )}
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
