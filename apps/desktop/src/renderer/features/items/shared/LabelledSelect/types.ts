export interface ILabelledSelectProps {
  label: string;
  testIds: { select: string; option?: string };
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Marks the select as invalid and links it to errorId when set */
  isInvalid?: boolean;
  errorId?: string;
}
