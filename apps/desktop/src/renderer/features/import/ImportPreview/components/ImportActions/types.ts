export interface IImportActionsProps {
  error: string | null;
  canConfirm: boolean;
  selectedCount?: number;
  onClose: () => void;
  onConfirm: () => void;
}
