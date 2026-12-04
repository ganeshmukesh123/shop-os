import { useRef, useState } from "react";
import type { Bill } from "@shopos/core";
import { BillView } from "../../../../billing/BillView";
import { useOpenBill } from "../../hooks/useOpenBill";
import { CancelBillDialog } from "../CancelBillDialog";
import { OpenBillPending } from "./OpenBillPending";
import type { IOpenBillProps } from "./types";

/**
 * One past bill in the same bill view the cashier saw when saving it, with a way back to the list
 * and, while it is posted, a way to cancel it.
 */
export function OpenBill({ billId, onBack }: IOpenBillProps) {
  const { opened, error } = useOpenBill(billId);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelledBill, setCancelledBill] = useState<Bill | null>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  if (!opened) return <OpenBillPending error={error} onBack={onBack} />;
  const shownBill = cancelledBill ?? opened.bill;
  return (
    <>
      <BillView
        bill={shownBill}
        lines={opened.lines}
        negativeStockItems={[]}
        onBack={onBack}
        backButtonRef={backButtonRef}
        onCancel={() => setIsCancelling(true)}
      />
      {isCancelling && (
        <CancelBillDialog
          bill={shownBill}
          fallbackFocusRef={backButtonRef}
          onClose={() => setIsCancelling(false)}
          onCancelled={(savedBill) => {
            setCancelledBill(savedBill);
            setIsCancelling(false);
          }}
        />
      )}
    </>
  );
}
