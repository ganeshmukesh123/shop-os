import { useCallback, useEffect, useState } from "react";
import type {
  ApprovalKind,
  IRoleDetail,
  IShopProfile,
  PermissionMode,
  RoleCode,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import {
  formatBpInput,
  formatPaiseInput,
  parsePercentToBp,
  parseRupeesToPaise,
} from "../discountInputs";
import type { IRoleLimitDraft } from "./types";

export const thresholdKey = (roleCode: RoleCode, permission: string) => `${roleCode}:${permission}`;

function buildLimitDrafts(roles: readonly IRoleDetail[]): Record<RoleCode, IRoleLimitDraft> {
  const entries = roles.map((detail) => [
    detail.role.code,
    {
      percent: formatBpInput(detail.role.discountLimitBp),
      rupees: formatPaiseInput(detail.role.discountLimitPaise),
    },
  ]);
  return Object.fromEntries(entries) as Record<RoleCode, IRoleLimitDraft>;
}

function buildThresholdDrafts(roles: readonly IRoleDetail[]): Record<string, string> {
  const pairs = roles.flatMap((detail) =>
    detail.permissions
      .filter((grant) => grant.permission === "stock.adjust")
      .map((grant) => [
        thresholdKey(detail.role.code, grant.permission),
        formatPaiseInput(grant.thresholdPaise),
      ]),
  );
  return Object.fromEntries(pairs);
}

export function useRoles() {
  const toast = useToast();
  const [roles, setRoles] = useState<IRoleDetail[] | null>(null);
  const [profile, setProfile] = useState<IShopProfile | null>(null);
  const [limitDrafts, setLimitDrafts] = useState<Record<RoleCode, IRoleLimitDraft>>(
    {} as Record<RoleCode, IRoleLimitDraft>,
  );
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});
  const [errorText, setErrorText] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const applyRoles = useCallback((nextRoles: IRoleDetail[]) => {
    setRoles(nextRoles);
    setLimitDrafts(buildLimitDrafts(nextRoles));
    setThresholdDrafts(buildThresholdDrafts(nextRoles));
  }, []);

  const load = useCallback(async () => {
    try {
      const [rolesResponse, shopProfile] = await Promise.all([
        call("roles.list", {}),
        call("settings.get", {}),
      ]);
      applyRoles(rolesResponse.roles);
      setProfile(shopProfile);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    }
  }, [applyRoles]);

  useEffect(() => {
    void load();
  }, [load]);

  const setPermissionMode = async (
    roleCode: RoleCode,
    permission: string,
    mode: PermissionMode,
  ) => {
    setErrorText("");
    setIsBusy(true);
    try {
      const response = await call("roles.setPermission", { roleCode, permission, mode });
      applyRoles(response.roles);
      toast("success", uiText.controlAdmin.roleGrid.permissionSaved);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const saveThreshold = async (roleCode: RoleCode, permission: string) => {
    setErrorText("");
    setIsBusy(true);
    try {
      const rawValue = thresholdDrafts[thresholdKey(roleCode, permission)] ?? "";
      const thresholdPaise = parseRupeesToPaise(rawValue);
      const response = await call("roles.setPermission", {
        roleCode,
        permission,
        mode: "allow",
        thresholdPaise,
      });
      applyRoles(response.roles);
      toast("success", uiText.controlAdmin.roleGrid.permissionSaved);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const saveDiscountLimits = async (roleCode: RoleCode) => {
    const draft = limitDrafts[roleCode];
    if (!draft) return;
    setErrorText("");
    setIsBusy(true);
    try {
      const discountLimitBp = parsePercentToBp(draft.percent);
      const discountLimitPaise = parseRupeesToPaise(draft.rupees);
      const response = await call("roles.setDiscountLimits", {
        roleCode,
        discountLimitBp,
        discountLimitPaise,
      });
      applyRoles(response.roles);
      toast("success", uiText.controlAdmin.roleGrid.limitsSaved);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  const toggleDelegatedKind = async (kind: ApprovalKind) => {
    if (!profile) return;
    setErrorText("");
    setIsBusy(true);
    try {
      const currentKinds = profile.managerDelegatedKinds ?? [];
      const hasKind = currentKinds.includes(kind);
      const nextKinds = hasKind
        ? currentKinds.filter((entry) => entry !== kind)
        : [...currentKinds, kind];
      const savedProfile = await call("settings.update", {
        ...profile,
        managerDelegatedKinds: nextKinds,
      });
      setProfile(savedProfile);
      toast("success", uiText.controlAdmin.delegation.saved);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    roles,
    delegatedKinds: profile?.managerDelegatedKinds ?? [],
    limitDrafts,
    thresholdDrafts,
    errorText,
    isBusy,
    setPermissionMode,
    updateThresholdDraft: (key: string, value: string) =>
      setThresholdDrafts((current) => ({ ...current, [key]: value })),
    saveThreshold,
    updateLimitDraft: (roleCode: RoleCode, patch: Partial<IRoleLimitDraft>) =>
      setLimitDrafts((current) => ({
        ...current,
        [roleCode]: { ...current[roleCode], ...patch },
      })),
    saveDiscountLimits,
    toggleDelegatedKind,
  };
}
