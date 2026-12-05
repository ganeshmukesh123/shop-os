export interface IImportActionsProps {
  error: string | null;
  canConfirm: boolean;
  onClose: () => void;
  onConfirm: () => void;
}
