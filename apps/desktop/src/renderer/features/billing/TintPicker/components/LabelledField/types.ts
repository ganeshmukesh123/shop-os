export interface ILabelledFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  /** Set while the field is invalid: the id of the message that says why. */
  errorId?: string;
}
