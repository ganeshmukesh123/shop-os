import type { PermissionMode, RoleCode } from "./permissions";

export interface IRolePermissionEntry {
  permission: string;
  mode: PermissionMode;
  thresholdPaise: number | null;
}

export interface IRoleSummary {
  id: string;
  code: RoleCode;
  label: string;
  discountLimitBp: number | null;
  discountLimitPaise: number | null;
}

export interface IRoleDetail {
  role: IRoleSummary;
  permissions: IRolePermissionEntry[];
}

export interface IRoleCommands {
  "roles.list": [Record<string, never>, { roles: IRoleDetail[] }];
  "roles.setPermission": [
    {
      roleCode: RoleCode;
      permission: string;
      mode: PermissionMode;
      thresholdPaise?: number | null;
    },
    { roles: IRoleDetail[] },
  ];
  "roles.setDiscountLimits": [
    {
      roleCode: RoleCode;
      discountLimitBp?: number | null;
      discountLimitPaise?: number | null;
    },
    { roles: IRoleDetail[] },
  ];
}

export const ROLE_NAMES = [
  "roles.list",
  "roles.setPermission",
  "roles.setDiscountLimits",
] as const satisfies readonly (keyof IRoleCommands)[];
