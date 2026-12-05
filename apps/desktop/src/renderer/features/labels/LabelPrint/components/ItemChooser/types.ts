import type { useLabelItems } from "../../hooks/useLabelItems";

export interface IItemChooserProps {
  items: ReturnType<typeof useLabelItems>;
}
