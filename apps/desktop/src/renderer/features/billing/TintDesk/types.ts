import type { IItem } from "@shopos/core";
import type { ITintedPick } from "../NewBillScreen/hooks/useBillForm/types";

export type TintDeskMode = "plain" | "tinted" | "tint_only";

export interface ISelectedShade {
  id: string;
  brandId: string | null;
  brandName: string;
  code: string;
  name: string;
}

export interface ITintDeskProps {
  /** Family ID when opened from a base_paint search match; omitted when opened via Tint only. */
  familyId?: string;
  title?: string;
  initialMode?: TintDeskMode;
  onClose: () => void;
  onAddPlain?: (item: IItem) => void;
  onAddTinted: (item: IItem, pick: ITintedPick) => void;
  onOpenFormula?: () => void;
}
