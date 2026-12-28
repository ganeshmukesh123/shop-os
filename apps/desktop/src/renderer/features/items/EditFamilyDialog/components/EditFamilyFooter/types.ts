export interface IEditFamilyFooterProps {
  summaryText: string;
  errorText: string | null;
  canSave: boolean;
  isBusy: boolean;
  onClose: () => void;
  onSave: () => void;
}
