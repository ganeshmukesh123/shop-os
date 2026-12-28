export interface IDiscardChangesDialogProps {
  isOpen: boolean;
  familyName: string;
  onDiscard: () => void;
  onKeepEditing: () => void;
}
