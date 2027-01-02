import type { ApprovalKind, IRoleDetail, PermissionMode, RoleCode } from "@shopos/core";

export interface IRoleLimitDraft {
  percent: string;
  rupees: string;
}

export interface IRolePermissionGridProps {
  roles: readonly IRoleDetail[];
  thresholdDrafts: Readonly<Record<string, string>>;
  isBusy: boolean;
  onModeChange: (roleCode: RoleCode, permission: string, mode: PermissionMode) => void;
  onThresholdChange: (key: string, value: string) => void;
  onSaveThreshold: (roleCode: RoleCode, permission: string) => void;
}

export interface IRoleLimitsSectionProps {
  roles: readonly IRoleDetail[];
  limitDrafts: Readonly<Record<RoleCode, IRoleLimitDraft>>;
  isBusy: boolean;
  onLimitChange: (roleCode: RoleCode, patch: Partial<IRoleLimitDraft>) => void;
  onSaveLimits: (roleCode: RoleCode) => void;
}

export interface IDelegationSectionProps {
  delegatedKinds: readonly ApprovalKind[];
  isBusy: boolean;
  onToggleKind: (kind: ApprovalKind) => void;
}
