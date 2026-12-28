import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Button, Dialog, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { MergePreview } from "./components/MergePreview";
import { ReasonField } from "./components/ReasonField";
import { REASON_FIELD_TEST_IDS } from "./components/ReasonField/constants";
import { SurvivorPicker } from "./components/SurvivorPicker";
import { useMergeForm } from "./hooks/useMergeForm";
import type { IMergeDialogProps } from "./types";
import { MERGE_DIALOG_TEST_IDS as TEST_IDS } from "./constants";

interface IMergeDialogFooterProps {
  error: string | null;
  errorId: string;
  isBusy: boolean;
  onClose: () => void;
  onMerge: () => void;
}

function MergeDialogFooter({ error, errorId, isBusy, onClose, onMerge }: IMergeDialogFooterProps) {
  const text = uiText.merge;
  return (
    <Flex direction="column" gap="3">
      {error && (
        <StatusMessage
          id={errorId}
          testId={REASON_FIELD_TEST_IDS.errorMessage}
          role="danger"
          label={text.errorLabel}
        >
          {error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button size="3" variant="soft" color="gray" onClick={onClose}>
          {uiText.common.close}
        </Button>
        <Button data-testid={TEST_IDS.mergeButton} size="3" loading={isBusy} onClick={onMerge}>
          {text.merge}
        </Button>
      </Flex>
    </Flex>
  );
}

/**
 * Merge a duplicate into the item to keep (spec 002 T051, research D6): pick it, see what moves,
 * give a reason, merge. Saved bills never change.
 */
export function MergeDialog({ item, onClose, onMerged }: IMergeDialogProps) {
  const form = useMergeForm(item, onMerged);
  const text = uiText.merge;
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} maxWidth="560px">
        <Dialog.Title>{fillText(text.title, { item: item.name })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DialogScrollBody gap="4">
          <SurvivorPicker
            query={form.query}
            matches={form.matches}
            survivorId={form.survivor?.id ?? ""}
            isInvalid={form.invalidField === "survivor"}
            errorId={form.errorId}
            onQuery={(nextQuery) => void form.setQuery(nextQuery)}
            onChoose={form.setSurvivorId}
          />
          {form.survivor && <MergePreview merged={item} survivor={form.survivor} />}
          <ReasonField
            reason={form.reason}
            isInvalid={form.invalidField === "reason"}
            errorId={form.errorId}
            onReason={form.setReason}
          />
        </DialogScrollBody>
        <MergeDialogFooter
          error={form.error}
          errorId={form.errorId}
          isBusy={form.isBusy}
          onClose={onClose}
          onMerge={() => void form.merge()}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
