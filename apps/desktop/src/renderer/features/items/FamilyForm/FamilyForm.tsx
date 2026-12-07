import { Button, Dialog, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { uiText } from "../../../shared/text/strings";
import { VariantPreview } from "../VariantPreview";
import { AxisPicker } from "./components/AxisPicker";
import { DuplicateWarning } from "./components/DuplicateWarning";
import { FamilyHeaderFields } from "./components/FamilyHeaderFields";
import { PaintFields } from "./components/PaintFields";
import type { IFamilyFormProps } from "./types";
import { useFamilyForm } from "./useFamilyForm";
import { FAMILY_FORM_TEST_IDS as TEST_IDS } from "./constants";

/**
 * A new item family (spec 002 T036, quickstart scenario 1): its own fields, up to 4 attributes,
 * the combinations to keep with a price and opening stock each, then Save.
 */
export function FamilyForm(props: IFamilyFormProps) {
  const { categories, brands, units, onClose, onSaved, onOpenExisting } = props;
  const form = useFamilyForm({ onSaved });
  const text = uiText.family;
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth="760px"
      >
        <Dialog.Title>{text.addTitle}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.requiredNote}
        </Dialog.Description>
        <DialogScrollBody>
          <Flex direction="column" gap="4">
            <FamilyHeaderFields {...form} categories={categories} brands={brands} units={units} />
            <PaintFields
              kind={form.kind}
              paint={form.paint}
              units={units}
              onChange={form.setPaint}
            />
            <AxisPicker
              axisKeys={form.axisKeys}
              axisValuesText={form.axisValuesText}
              axisLimitReason={form.axisLimitReason}
              onToggle={form.toggleAxis}
              onValuesChange={form.setAxisValuesText}
            />
            <Flex>
              <Button
                data-testid={TEST_IDS.showCombinationsButton}
                size="3"
                variant="soft"
                onClick={() => void form.preview()}
              >
                {text.preview}
              </Button>
            </Flex>
            <VariantPreview
              rows={form.rows}
              unit={form.unit}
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
            {form.duplicates.length > 0 && (
              <DuplicateWarning
                duplicates={form.duplicates}
                onSaveAnyway={form.saveAnyway}
                onOpenExisting={onOpenExisting}
              />
            )}
          </Flex>
        </DialogScrollBody>
        <Flex gap="3" justify="end" pt="4">
          <Button size="3" variant="soft" color="gray" onClick={onClose}>
            {uiText.common.close}
          </Button>
          <Button
            data-testid={TEST_IDS.saveFamilyButton}
            size="3"
            loading={form.isBusy}
            onClick={() => void form.save()}
          >
            {text.save}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
