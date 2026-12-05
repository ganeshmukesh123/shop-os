import type { useTintCharges } from "./hooks/useTintCharges";

export interface ITintChargesProps {
  /** Held by the screen, so unsaved edits survive a switch to the Shades tab */
  charges: ReturnType<typeof useTintCharges>;
}
