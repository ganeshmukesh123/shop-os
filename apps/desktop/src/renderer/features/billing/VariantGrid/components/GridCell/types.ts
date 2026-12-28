import type { IGridCell, IItem } from "@shopos/core";

export interface IGridCellProps {
  cell: IGridCell | null;
  item: IItem | undefined;
  row: number;
  column: number;
  onPick: (item: IItem) => void;
}
