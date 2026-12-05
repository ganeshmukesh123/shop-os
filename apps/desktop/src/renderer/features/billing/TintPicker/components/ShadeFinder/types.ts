import type { IShadeSearch } from "../../../../../shared/hooks/useShadeSearch/types";

export interface IShadeFinderProps {
  search: IShadeSearch;
  shadeId: string;
  onChoose: (shadeId: string) => void;
}
