export interface IReverseCellProps {
  isReversed: boolean;
  daysLeft: number;
  isReversing: boolean;
  reason: string;
  isReasonMissing: boolean;
  onStartReverse: () => void;
  onReason: (reason: string) => void;
  onConfirm: () => void;
}

export type IReasonBoxProps = Pick<
  IReverseCellProps,
  "reason" | "isReasonMissing" | "onReason" | "onConfirm"
>;
