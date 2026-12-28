export interface IReasonFieldProps {
  reason: string;
  isInvalid?: boolean;
  errorId?: string;
  onReason: (reason: string) => void;
}
