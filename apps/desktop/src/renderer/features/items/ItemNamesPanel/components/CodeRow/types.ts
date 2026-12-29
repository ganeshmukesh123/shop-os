import type { ReactNode } from "react";

export interface ICodeRowProps {
  value: string;
  controls: ReactNode;
  onRemove: () => void;
  isDisabled: boolean;
}
