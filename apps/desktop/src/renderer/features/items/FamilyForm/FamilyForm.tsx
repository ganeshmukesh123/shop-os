import { Button, Dialog, Flex } from "@radix-ui/themes";
import { defaultAllowsDecimal } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { VariantPreview } from "../VariantPreview";
import { AxisPicker } from "./components/AxisPicker";
import { DuplicateWarning } from "./components/DuplicateWarning";
import { FamilyHeaderFields } from "./components/FamilyHeaderFields";
import { PaintFields } from "./components/PaintFields";
import { FAMILY_ERRORS_ID } from "./constants";
import type { IFamilyFormProps } from "./types";
import { previewRowIssues, useFamilyForm } from "./useFamilyForm";

/**
 * A new item family (spec 002 T036, quickstart scenario 1): its own fields, up to 4 attributes,
 * the combinations to keep with a price and opening stock each, then Save.
 */
export function FamilyForm(props: IFamilyFormProps) {
  const { categories, brands, units, onClose, onSaved, onOpenExisting } = props;
  const form = useFamilyForm({ onSaved });
  const text = uiText.family;
  // Marks follow what is typed now: a box is unmarked as soon as it is fixed.
  const isRefused = form.errors.length > 0;
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content maxWidth="760px">
        <Dialog.Title>{text.addTitle}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.requiredNote}
        </Dialog.Description>
        <Flex direction="column" gap="4">
          <FamilyHeaderFields
            {...form}
            categories={categories}
            brands={brands}
            units={units}
            isNameInvalid={isRefused && form.name.trim() === ""}
            isUnitInvalid={isRefused && form.unit === ""}
          />
          <PaintFields kind={form.kind} paint={form.paint} units={units} onChange={form.setPaint} />
          <AxisPicker
            axisKeys={form.axisKeys}
            axisValuesText={form.axisValuesText}
            axisLimitReason={form.axisLimitReason}
            onToggle={form.toggleAxis}
            onValuesChange={form.setAxisValuesText}
          />
          <Flex>
            <Button size="3" variant="soft" onClick={() => void form.preview()}>
              {text.preview}
            </Button>
          </Flex>
          <VariantPreview
            rows={form.rows}
            unit={form.unit}
            issues={isRefused ? previewRowIssues(form.rows, defaultAllowsDecimal(form.unit)) : {}}
            errorId={FAMILY_ERRORS_ID}
            onToggle={form.toggleRow}
            onPrice={form.setRowPrice}
            onOpening={form.setRowOpening}
            onHsn={form.setRowHsn}
          />
          {form.errors.length > 0 && (
            <StatusMessage id={FAMILY_ERRORS_ID} role="danger" label={text.errorLabel}>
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
          <Flex gap="3" justify="end">
            <Button size="3" variant="soft" color="gray" onClick={onClose}>
              {uiText.common.close}
            </Button>
            <Button size="3" loading={form.isBusy} onClick={() => void form.save()}>
              {text.save}
            </Button>
          </Flex>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
