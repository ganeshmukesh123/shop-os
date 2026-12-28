import type { FlexProps } from "@radix-ui/themes";
import type { ReactNode } from "react";

export interface IDialogScrollBodyProps {
  children: ReactNode;
  /** Space between the body's parts, as a Radix space step ("3" is 12 px at 100%) */
  gap?: FlexProps["gap"];
}
