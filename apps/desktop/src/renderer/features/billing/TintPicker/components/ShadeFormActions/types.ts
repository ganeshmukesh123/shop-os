export interface IShadeFormActionsProps {
  error: string | null;
  /** Save and Back wait while the shade is being saved */
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => void;
}
