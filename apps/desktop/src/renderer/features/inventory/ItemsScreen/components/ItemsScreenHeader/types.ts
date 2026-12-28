import type { ILikelyDuplicate } from "@shopos/core";

export interface IItemsScreenHeaderProps {
  onAdd: () => void;
  /** A More-menu tool saved something: reload the list and the counts */
  onChanged: () => void;
  onOpenExisting: (duplicate: ILikelyDuplicate) => void;
}
