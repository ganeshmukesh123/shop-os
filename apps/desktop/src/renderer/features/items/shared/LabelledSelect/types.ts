export interface ILabelledSelectProps {
  label: string;
  testIds: { select: string; option?: string };
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}
