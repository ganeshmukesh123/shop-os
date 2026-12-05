export interface IAddEntryProps {
  /** The text box's accessible name, e.g. "New barcode" */
  boxLabel: string;
  boxPlaceholder: string;
  buttonLabel: string;
  isDisabled: boolean;
  /** Whether the trimmed value is already in the list */
  isListed: (value: string) => boolean;
  /** The "already listed" sentence for a value */
  duplicateText: (value: string) => string;
  onAdd: (value: string) => void;
}
