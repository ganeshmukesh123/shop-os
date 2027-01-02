import type { IMachineTintShade } from "@shopos/core";

export interface ITintedNoteProps {
  colorants?: readonly { name: string; qtyMilli: number }[];
  shade?: IMachineTintShade | null;
}
