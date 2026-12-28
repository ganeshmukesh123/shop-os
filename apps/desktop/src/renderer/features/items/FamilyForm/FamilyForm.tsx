import { useId } from "react";
import { Box, Button, Dialog, Flex } from "@radix-ui/themes";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { VariantPreview } from "../VariantPreview";
import { AxisPicker } from "./components/AxisPicker";
import { DuplicateWarning } from "./components/DuplicateWarning";
import { FamilyHeaderFields } from "./components/FamilyHeaderFields";
import { PaintFields } from "./components/PaintFields";
import { FAMILY_FORM_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyFormProps } from "./types";
import { useFamilyForm } from "./useFamilyForm";

interface IFamilyFormFooterProps {
  form: ReturnType<typeof useFamilyForm>;
  errorId: string;
  onClose: () => void;
  onOpenExisting?: IFamilyFormProps["onOpenExisting"];
}

function FamilyFormFooter({ form, errorId, onClose, onOpenExisting }: IFamilyFormFooterProps) {
  const text = uiText.family;
  return (
    <Flex direction="column" gap="3">
      {form.errors.length > 0 && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          id={errorId}
          role="danger"
          label={text.errorLabel}
        >
          {form.errors.join(" ")}
        </StatusMessage>
      )}
      {form.duplicates.length > 0 && (
        <Box className="shopos-dialog-footer-alert">
          <DuplicateWarning
            duplicates={form.duplicates}
            onSaveAnyway={form.saveAnyway}
            onOpenExisting={onOpenExisting}
          />
        </Box>
      )}
      <Flex gap="3" justify="end">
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
    </Flex>
  );
}

interface IFamilyFormBodyProps {
  form: ReturnType<typeof useFamilyForm>;
  errorId: string;
  categories: IFamilyFormProps["categories"];
  brands: IFamilyFormProps["brands"];
  units: IFamilyFormProps["units"];
}

function FamilyFormBody({ form, errorId, categories, brands, units }: IFamilyFormBodyProps) {
  return (
    <DialogScrollBody gap="4">
      <FamilyHeaderFields
        {...form}
        categories={categories}
        brands={brands}
        units={units}
        isNameInvalid={form.issues.isNameInvalid}
        isUnitInvalid={form.issues.isUnitInvalid}
        errorId={errorId}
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
        <Button
          data-testid={TEST_IDS.showCombinationsButton}
          size="3"
          variant="soft"
          onClick={() => void form.preview()}
        >
          {uiText.family.preview}
        </Button>
      </Flex>
      <VariantPreview
        rows={form.rows}
        unit={form.unit}
        issues={form.issues.rowIssues}
        errorId={errorId}
        onToggle={form.toggleRow}
        onPrice={form.setRowPrice}
        onOpening={form.setRowOpening}
        onHsn={form.setRowHsn}
      />
    </DialogScrollBody>
  );
}

/**
 * A new item family (spec 002 T036, quickstart scenario 1): its own fields, up to 4 attributes,
 * the combinations to keep with a price and opening stock each, then Save.
 */
export function FamilyForm(props: IFamilyFormProps) {
  const { categories, brands, units, onClose, onSaved, onOpenExisting } = props;
  const form = useFamilyForm({ onSaved });
  const errorId = useId();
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
        <FamilyFormBody
          form={form}
          errorId={errorId}
          categories={categories}
          brands={brands}
          units={units}
        />
        <FamilyFormFooter
          form={form}
          errorId={errorId}
          onClose={onClose}
          onOpenExisting={onOpenExisting}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
