import { Button, Dialog, Flex } from "@radix-ui/themes";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { VariantPreview } from "../VariantPreview";
import { ValuesStep } from "./components/ValuesStep";
import { ADD_VARIANTS_FORM_TEST_IDS as TEST_IDS } from "./constants";
import { useAddVariants } from "./hooks/useAddVariants";
import type { IAddVariantsFormProps } from "./types";

interface IAddVariantsFooterProps {
  errors: readonly string[];
  hasAttributes: boolean;
  isBusy: boolean;
  onClose: () => void;
  onSave: () => void;
}

function AddVariantsFooter(props: IAddVariantsFooterProps) {
  const { errors, hasAttributes, isBusy, onClose, onSave } = props;
  const text = uiText.family;
  return (
    <Flex direction="column" gap="3" pt="4">
      {errors.length > 0 && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {errors.join(" ")}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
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
            loading={isBusy}
            onClick={onSave}
          >
            {text.addVariants.save}
          </Button>
        )}
      </Flex>
    </Flex>
  );
}

function AddVariantsBody({
  form,
  unit,
}: {
  form: ReturnType<typeof useAddVariants>;
  unit: string;
}) {
  const text = uiText.family;
  return (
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
      </Flex>
    </DialogScrollBody>
  );
}

/**
 * Add variants to an existing family (spec 002 T100, OD-10): add values to its attributes,
 * preview only the new combinations in the family form's grid, then save the ticked ones.
 */
export function AddVariantsForm({ familyId, onClose, onSaved }: IAddVariantsFormProps) {
  const form = useAddVariants(familyId, onSaved);
  const text = uiText.family;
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
        <AddVariantsBody form={form} unit={unit} />
        <AddVariantsFooter
          errors={form.errors}
          hasAttributes={form.axisKeys.length > 0}
          isBusy={form.isBusy}
          onClose={onClose}
          onSave={() => void form.save()}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
