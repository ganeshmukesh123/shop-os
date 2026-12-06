export interface IMergeLogDialogProps {
  /** A merge was reversed: the item list should reload */
  onReversed: () => void;
  onClose: () => void;
}
