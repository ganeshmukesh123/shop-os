import type { ITintShade } from "@shopos/core";

export interface IShadeTableProps {
  shades: readonly ITintShade[];
  onVersions: (shade: ITintShade) => void;
}
