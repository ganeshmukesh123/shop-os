import { Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { ROLES_TEST_IDS as TEST_IDS } from "./constants";
import { DelegationSection } from "./DelegationSection";
import { RoleLimitsSection } from "./RoleLimitsSection";
import { RolePermissionGrid } from "./RolePermissionGrid";
import { useRoles } from "./useRoles";

export function RolesScreen() {
  const state = useRoles();

  if (!state.roles) {
    return <Text data-testid={TEST_IDS.loadingText}>{uiText.common.loading}…</Text>;
  }

  const hasError = state.errorText.length > 0;

  return (
    <Flex direction="column" gap="5" data-testid={TEST_IDS.section}>
      {hasError && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
          {state.errorText}
        </StatusMessage>
      )}
      <DelegationSection
        delegatedKinds={state.delegatedKinds}
        isBusy={state.isBusy}
        onToggleKind={(kind) => void state.toggleDelegatedKind(kind)}
      />
      <RoleLimitsSection
        roles={state.roles}
        limitDrafts={state.limitDrafts}
        isBusy={state.isBusy}
        onLimitChange={state.updateLimitDraft}
        onSaveLimits={(roleCode) => void state.saveDiscountLimits(roleCode)}
      />
      <RolePermissionGrid
        roles={state.roles}
        thresholdDrafts={state.thresholdDrafts}
        isBusy={state.isBusy}
        onModeChange={(roleCode, permission, mode) =>
          void state.setPermissionMode(roleCode, permission, mode)
        }
        onThresholdChange={state.updateThresholdDraft}
        onSaveThreshold={(roleCode, permission) => void state.saveThreshold(roleCode, permission)}
      />
    </Flex>
  );
}
