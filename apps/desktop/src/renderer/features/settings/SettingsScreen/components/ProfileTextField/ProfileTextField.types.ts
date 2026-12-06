export interface IProfileTextFieldProps {
  label: string;
  help?: string;
  value: string;
  placeholder: string;
  maxLength: number;
  onTextChange: (text: string) => void;
}
