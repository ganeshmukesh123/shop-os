export interface IImportActionsProps {
  error: string | null;
  isErrorExpired?: boolean;
  canConfirm: boolean;
  selectedCount?: number;
  onClose: () => void;
  onConfirm: () => void;
  onReopenFile?: () => void;
}
