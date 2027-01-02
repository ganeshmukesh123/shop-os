import { ApprovalPrompt } from "../../control/ApprovalPrompt";
import type { IApprovalPromptProps } from "../../control/ApprovalPrompt/types";

/** Counter billing approval prompt (spec 003 T035): wraps 005's PIN dialog with timeout revert hook. */
export function BillingApprovalPrompt(props: IApprovalPromptProps) {
  return <ApprovalPrompt {...props} />;
}
