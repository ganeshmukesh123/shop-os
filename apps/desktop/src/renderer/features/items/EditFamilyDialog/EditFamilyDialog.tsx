import { Dialog } from "@radix-ui/themes";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { useReturnFocus } from "../../../shared/hooks/useReturnFocus";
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

const titleOf = (familyName: string) =>
  familyName ? fillText(TEXT.title, { name: familyName }) : TEXT.titleEmpty;

const footerSummaryOf = (
  summary: ReturnType<typeof useEditFamily>["summary"],
  hasUnpreviewedNewValues: boolean,
) =>
  summary.hasChanges === false && hasUnpreviewedNewValues
    ? TEXT.showCombinationsFirst
    : summaryText(summary);

function useEditFamilyDialogState({ familyId, onClose, onSaved }: IEditFamilyDialogProps) {
  const edit = useEditFamily(familyId, onSaved);
  const lists = useCatalogueLists(true);
  const returnFocus = useReturnFocus();
  const guard = useDiscardGuard(edit.isDirty, edit.isBusy, onClose);
  const familyName = edit.detail?.family.name ?? "";
  return { edit, lists, returnFocus, guard, familyName };
}

/**
 * Edit family (spec 021 US4): the family's details, values and items in one form, saved all
 * together; Esc or Close with changes asks first (FR-020).
 */
export function EditFamilyDialog(props: IEditFamilyDialogProps) {
  const { edit, lists, returnFocus, guard, familyName } = useEditFamilyDialogState(props);
  return (
    <>
      <Dialog.Root open onOpenChange={(isOpen) => isOpen || guard.requestClose()}>
        <Dialog.Content
          onCloseAutoFocus={returnFocus}
          data-testid={TEST_IDS.dialog}
          maxWidth={DIALOG_MAX_WIDTH}
          className={DIALOG_FIXED_ENDS_CLASS}
        >
          <Dialog.Title>{titleOf(familyName)}</Dialog.Title>
          <Dialog.Description size="2" mb="3">
            {TEXT.description}
          </Dialog.Description>
          <DialogScrollBody>
            <EditFamilyBody edit={edit} lists={lists} hasLoadError={edit.errorText !== null} />
          </DialogScrollBody>
          <EditFamilyFooter
            summaryText={footerSummaryOf(edit.summary, edit.hasUnpreviewedNewValues)}
            errorText={edit.errorText ?? lists.error}
            canSave={edit.summary.hasChanges || edit.hasProblems}
            isBusy={edit.isBusy}
            onClose={guard.requestClose}
            onSave={() => void edit.save()}
          />
        </Dialog.Content>
      </Dialog.Root>
      <DiscardChangesDialog
        isOpen={guard.isAsking}
        familyName={familyName}
        onDiscard={props.onClose}
        onKeepEditing={guard.keepEditing}
      />
    </>
  );
}
