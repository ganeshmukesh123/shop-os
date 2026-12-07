import { Dialog } from "@radix-ui/themes";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { useCatalogueLists } from "../hooks/useCatalogueLists";
import { DiscardChangesDialog } from "./components/DiscardChangesDialog";
import { EditFamilyBody } from "./components/EditFamilyBody";
import { EditFamilyFooter } from "./components/EditFamilyFooter";
import { DIALOG_MAX_WIDTH, EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "./constants";
import { summaryText } from "./editFamilySummary";
import { useDiscardGuard } from "./hooks/useDiscardGuard";
import { useEditFamily } from "./hooks/useEditFamily";
import type { IEditFamilyDialogProps } from "./types";

const TEXT = uiText.editFamily;

/**
 * Edit family (spec 021 US4): the family's details, values and items in one form, saved all
 * together; Esc or Close with changes asks first (FR-020).
 */
export function EditFamilyDialog({ familyId, onClose, onSaved }: IEditFamilyDialogProps) {
  const edit = useEditFamily(familyId, onSaved);
  const lists = useCatalogueLists(true);
  const guard = useDiscardGuard(edit.isDirty, onClose);
  const { detail, form } = edit;
  const familyName = detail?.family.name ?? "";
  return (
    <>
      <Dialog.Root open onOpenChange={(isOpen) => isOpen || guard.requestClose()}>
        <Dialog.Content
          data-testid={TEST_IDS.dialog}
          maxWidth={DIALOG_MAX_WIDTH}
          className={DIALOG_FIXED_ENDS_CLASS}
        >
          <Dialog.Title>{fillText(TEXT.title, { name: familyName })}</Dialog.Title>
          <Dialog.Description size="2" mb="3">
            {TEXT.description}
          </Dialog.Description>
          <DialogScrollBody>
            <EditFamilyBody detail={detail} form={form} edit={edit} lists={lists} />
          </DialogScrollBody>
          <EditFamilyFooter
            summaryText={summaryText(edit.summary)}
            errorText={edit.errorText}
            canSave={edit.isDirty}
            isBusy={edit.isBusy}
            onClose={guard.requestClose}
            onSave={() => void edit.save()}
          />
        </Dialog.Content>
      </Dialog.Root>
      <DiscardChangesDialog
        isOpen={guard.isAsking}
        familyName={familyName}
        onDiscard={onClose}
        onKeepEditing={guard.keepEditing}
      />
    </>
  );
}
