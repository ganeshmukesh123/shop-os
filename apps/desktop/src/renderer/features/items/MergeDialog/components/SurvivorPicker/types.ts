import type { IItem } from "@shopos/core";

export interface ISurvivorPickerProps {
  query: string;
  matches: readonly IItem[];
  survivorId: string;
  isInvalid?: boolean;
  errorId?: string;
  onQuery: (query: string) => void;
  onChoose: (survivorId: string) => void;
}
