import { useEffect, useState } from "react";
import { Button, Dialog, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { formatRupees, type ApprovalKind, type IApprovalRecord } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusBadge } from "../../../shared/components/StatusBadge";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { LAYOUT } from "../../../shared/constants/layout";
import { uiText } from "../../../shared/text/strings";
import { APPROVAL_PROMPT_TEST_IDS as TEST_IDS } from "./constants";
import type { IApprovalPromptProps, IApprovalRequirement } from "./types";

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Extracts an approval requirement from an ApiError(APPROVAL_REQUIRED), if present. */
export function extractApprovalRequirement(
  caughtError: unknown,
  fallback?: Omit<IApprovalRequirement, "kind"> & { kind?: ApprovalKind },
): IApprovalRequirement | null {
  if (!(caughtError instanceof ApiError) || caughtError.code !== "APPROVAL_REQUIRED") {
    return null;
  }
  const details = (caughtError.details ?? {}) as Record<string, unknown>;
  const list = Array.isArray(details.required)
    ? (details.required as Array<Record<string, unknown>>)
    : [];
  const primary = list[0] ?? details;
  const kind = (primary.kind ?? fallback?.kind) as ApprovalKind | undefined;
  const subjectType = (primary.subjectType ?? fallback?.subjectType) as string | undefined;
  const subjectId = (primary.subjectId ?? fallback?.subjectId) as string | undefined;
  if (!kind || !subjectType || !subjectId) return null;
  return {
    kind,
    subjectType,
    subjectId,
    subjectFingerprint:
      typeof primary.subjectFingerprint === "string"
        ? primary.subjectFingerprint
        : fallback?.subjectFingerprint,
    amountPaise:
      typeof primary.amountPaise === "number" || primary.amountPaise === null
        ? primary.amountPaise
        : (fallback?.amountPaise ?? null),
    detail:
      primary.detail && typeof primary.detail === "object"
        ? (primary.detail as Record<string, unknown>)
        : (fallback?.detail ?? {}),
  };
}

export function ApprovalPrompt({
  requirement,
  onApproved,
  onRejected,
  onCancel,
  onTimeout,
}: IApprovalPromptProps) {
  const text = uiText.controlAdmin.approval;
  const placeholders = uiText.controlAdmin.placeholders;
  const [approval, setApproval] = useState<IApprovalRecord | null>(null);
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [requesterName, setRequesterName] = useState("");
  const [approverId, setApproverId] = useState("");
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");
  const [remainingMs, setRemainingMs] = useState(120_000);
  const [errorText, setErrorText] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([
      call("session.current", {}),
      call("approvals.request", {
        kind: requirement.kind,
        subjectType: requirement.subjectType,
        subjectId: requirement.subjectId,
        subjectFingerprint: requirement.subjectFingerprint,
        amountPaise: requirement.amountPaise ?? null,
        detail: requirement.detail,
      }),
    ])
      .then(([session, created]) => {
        if (!active) return;
        setApproval(created.approval);
        setAccounts(session.accounts);
        setRequesterName(session.user?.name ?? "");
        const preferred =
          session.accounts.find((entry) => entry.id !== session.user?.id) ?? session.accounts[0];
        if (preferred) setApproverId(preferred.id);
        setRemainingMs(Math.max(0, created.approval.expiresAt - Date.now()));
      })
      .catch((caughtError) => {
        if (active) setErrorText(messageOf(caughtError));
      });
    return () => {
      active = false;
    };
  }, [requirement]);

  useEffect(() => {
    if (!approval) return;
    const interval = setInterval(() => {
      setRemainingMs(Math.max(0, approval.expiresAt - Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, [approval]);

  const isExpired = approval !== null && remainingMs <= 0;

  useEffect(() => {
    if (isExpired && onTimeout) {
      onTimeout();
    }
  }, [isExpired, onTimeout]);

  async function decide(decision: "approve" | "reject") {
    if (!approval) return;
    setErrorText("");
    setIsBusy(true);
    try {
      const response = await call("approvals.decideAtCounter", {
        approvalId: approval.id,
        approverUserId: approverId,
        pin,
        decision,
        ...(decision === "reject" ? { reason } : {}),
      });
      if (decision === "approve") {
        onApproved(response.approval.id);
      } else {
        onRejected(response.approval.reason ?? reason);
      }
    } catch (caughtError) {
      setPin("");
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  const kindLabel = text.kinds[requirement.kind] ?? requirement.kind;
  const itemText =
    typeof requirement.detail.item === "string" ? ` — ${requirement.detail.item}` : "";
  const billNoText =
    typeof requirement.detail.billNo === "string" ? ` — ${requirement.detail.billNo}` : "";

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && !isBusy && onCancel()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth={LAYOUT.cancelDialogWidth}
      >
        <Dialog.Title>{text.title}</Dialog.Title>
        <Dialog.Description data-testid={TEST_IDS.summaryText} size="2" mb="3">
          {kindLabel}
          {itemText}
          {billNoText}
        </Dialog.Description>
        <DialogScrollBody gap="3">
          <Flex justify="between" align="center" wrap="wrap" gap="2">
            <Text size="2" data-testid={TEST_IDS.requesterText}>
              {text.requestedBy}: <b>{requesterName}</b>
            </Text>
            <StatusBadge
              testId={TEST_IDS.countdownText}
              role={isExpired ? "danger" : "warning"}
              label={isExpired ? text.expired : `${text.expiresIn} ${formatCountdown(remainingMs)}`}
            />
          </Flex>
          {requirement.amountPaise !== null && requirement.amountPaise !== undefined && (
            <Text size="2" data-testid={TEST_IDS.amountText}>
              {text.amount}: <b>{formatRupees(requirement.amountPaise)}</b>
            </Text>
          )}
          <Flex direction="column" gap="1">
            <Text size="2" weight="medium">
              {text.approver}
            </Text>
            <Select.Root value={approverId} onValueChange={setApproverId} disabled={isBusy}>
              <Select.Trigger data-testid={TEST_IDS.approverSelect} aria-label={text.approver} />
              <Select.Content>
                {accounts.map((account) => (
                  <Select.Item key={account.id} value={account.id}>
                    {account.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
          </Flex>
          <Text as="label" size="2" weight="medium">
            {text.pin}
            <TextField.Root
              mt="1"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder={placeholders.pin}
              data-testid={TEST_IDS.pinInput}
              value={pin}
              disabled={isBusy || isExpired}
              onChange={(changeEvent) => setPin(changeEvent.target.value.replace(/\D/g, ""))}
            />
          </Text>
          <Text as="label" size="2" weight="medium">
            {text.rejectReason}
            <TextField.Root
              mt="1"
              maxLength={200}
              placeholder={placeholders.rejectReason}
              data-testid={TEST_IDS.reasonInput}
              value={reason}
              disabled={isBusy || isExpired}
              onChange={(changeEvent) => setReason(changeEvent.target.value)}
            />
          </Text>
        </DialogScrollBody>
        <Flex direction="column" gap="3">
          {errorText && (
            <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
              {errorText}
            </StatusMessage>
          )}
          <Flex gap="2" justify="end">
            <Button
              variant="soft"
              color="gray"
              data-testid={TEST_IDS.cancelButton}
              disabled={isBusy}
              onClick={onCancel}
            >
              {text.cancel}
            </Button>
            <Button
              variant="soft"
              color="red"
              data-testid={TEST_IDS.rejectButton}
              disabled={isBusy || isExpired || !approval}
              onClick={() => void decide("reject")}
            >
              {text.reject}
            </Button>
            <Button
              data-testid={TEST_IDS.approveButton}
              disabled={isBusy || isExpired || !approval}
              onClick={() => void decide("approve")}
            >
              {text.approve}
            </Button>
          </Flex>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
