export interface IReverseCellProps {
  isReversed: boolean;
  daysLeft: number;
  isReversing: boolean;
  reason: string;
  isReasonMissing: boolean;
  errorId: string;
  onStartReverse: () => void;
  onReason: (reason: string) => void;
  onConfirm: () => void;
}

export type IReasonBoxProps = Pick<
  IReverseCellProps,
  "reason" | "isReasonMissing" | "errorId" | "onReason" | "onConfirm"
>;
