import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import type { ITintChargeRow } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { ToastProvider } from "../../../../../shared/components/Toast";
import { useTintCharges } from "./useTintCharges";

/** Spec 002 FR-015: Save before the charges load sends nothing, so it cannot wipe the 4 L charge. */
const withToasts = ({ children }: { children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

describe("useTintCharges (spec 002 FR-015)", () => {
  it("sends nothing when Save is called while the charges are still loading", async () => {
    const fake = installFakeShopos({
      "tint.charges.list": () => new Promise<{ rules: ITintChargeRow[] }>(() => {}),
      "tint.charges.save": (input) => ({ rules: input.rules }),
    });
    const { result } = renderHook(() => useTintCharges(), { wrapper: withToasts });

    await act(() => result.current.save());

    expect(result.current.isLocked).toBe(true);
    expect(fake.calls.some((call) => call.commandName === "tint.charges.save")).toBe(false);
  });
});
