export interface IShadeFormActionsProps {
  error: string | null;
  errorId?: string;
  /** Save and Back wait while the shade is being saved */
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => void;
}
