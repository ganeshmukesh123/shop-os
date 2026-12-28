import type { IItem } from "@shopos/core";

export interface ISurvivorPickerProps {
  query: string;
  matches: readonly IItem[];
  survivorId: string;
  onQuery: (query: string) => void;
  onChoose: (survivorId: string) => void;
}
