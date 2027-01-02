import type { IApprovalPort } from "../services/approvals/ApprovalService";
import type { IAuditPort } from "../services/audit/AuditService";
import type { IPartyLedgerPort } from "../services/ledger/partyLedgerAdapter";

/**
 * Shared main-process service ports for Feature 003 (spec 003 T003).
 * Backed by the real Feature 004 and Feature 005 implementations.
 */
export type ApprovalPort = IApprovalPort;
export type AuditPort = IAuditPort;
export type PartyLedgerPort = IPartyLedgerPort;

export interface IBillingPorts {
  approvals: ApprovalPort;
  audit: AuditPort;
  partyLedger: PartyLedgerPort;
}
