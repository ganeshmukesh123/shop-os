import type { ITintShade } from "@shopos/core";

/** The latest answer to the shade search: for which query, the shades, or why it failed. */
export interface IShadeAnswer {
  query: string;
  brandId?: string;
  shades: ITintShade[];
  error: string | null;
}

export interface IShadeSearch {
  query: string;
  brandId: string | undefined;
  shades: readonly ITintShade[];
  error: string | null;
  /** The answer for what is typed came back with no shade; false while it is still on its way */
  isNoMatch: boolean;
  setQuery: (query: string) => void;
  setBrandId: (brandId: string | undefined) => void;
  /** A shade just saved joins the list, so it can be chosen at once */
  remember: (shade: ITintShade) => void;
}
