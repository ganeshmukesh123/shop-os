import { Button, Flex, Heading, Select, Table, Text, TextField } from "@radix-ui/themes";
import type { PermissionMode, RoleCode } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import { PERMISSION_MODES, PERMISSION_ORDER, ROLES_TEST_IDS as TEST_IDS } from "./constants";
import type { IRolePermissionGridProps } from "./types";
import { thresholdKey } from "./useRoles";

interface IPermissionCellProps {
  roleCode: RoleCode;
  permission: string;
  mode: PermissionMode;
  thresholdValue: string;
  isBusy: boolean;
  onModeChange: (mode: PermissionMode) => void;
  onThresholdChange: (value: string) => void;
  onSaveThreshold: () => void;
}

function PermissionCell(props: IPermissionCellProps) {
  const { roleCode, permission, mode, thresholdValue, isBusy } = props;
  const adminText = uiText.controlAdmin;
  const hasThreshold = permission === "stock.adjust" && mode === "allow";
  return (
    <Table.Cell>
      <Select.Root
        size="1"
        value={mode}
        disabled={isBusy}
        onValueChange={(nextMode) => props.onModeChange(nextMode as PermissionMode)}
      >
        <Select.Trigger
          data-testid={TEST_IDS.modeSelect}
          aria-label={`${adminText.roles[roleCode]} ${permission}`}
        />
        <Select.Content>
          {PERMISSION_MODES.map((option) => (
            <Select.Item key={option} value={option}>
              {adminText.modes[option]}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      {hasThreshold && (
        <Flex gap="1" align="center" mt="1">
          <Text size="1" color="gray">
            {adminText.roleGrid.thresholdLabel}
          </Text>
          <TextField.Root
            size="1"
            inputMode="decimal"
            aria-label={`${roleCode} ${permission} threshold`}
            placeholder={adminText.placeholders.threshold}
            data-testid={TEST_IDS.thresholdInput}
            value={thresholdValue}
            onChange={(changeEvent) => props.onThresholdChange(changeEvent.target.value)}
          />
          <Button
            size="1"
            variant="soft"
            data-testid={TEST_IDS.saveThresholdButton}
            disabled={isBusy}
            onClick={props.onSaveThreshold}
          >
            {adminText.roleGrid.saveThreshold}
          </Button>
        </Flex>
      )}
    </Table.Cell>
  );
}

export function RolePermissionGrid(props: IRolePermissionGridProps) {
  const { roles, thresholdDrafts, isBusy, onModeChange, onThresholdChange, onSaveThreshold } =
    props;
  const adminText = uiText.controlAdmin;

  return (
    <Flex direction="column" gap="2">
      <Heading size="4">{adminText.roleGrid.title}</Heading>
      <Table.Root variant="surface" size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{adminText.roleGrid.permissionColumn}</Table.ColumnHeaderCell>
            {roles.map((detail) => (
              <Table.ColumnHeaderCell key={detail.role.code}>
                {adminText.roles[detail.role.code]}
              </Table.ColumnHeaderCell>
            ))}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {PERMISSION_ORDER.map((permission) => (
            <Table.Row key={permission} data-testid={TEST_IDS.permissionRow}>
              <Table.RowHeaderCell>
                {adminText.permissions[permission as keyof typeof adminText.permissions] ??
                  permission}
              </Table.RowHeaderCell>
              {roles.map((detail) => {
                const grant = detail.permissions.find((entry) => entry.permission === permission);
                const key = thresholdKey(detail.role.code, permission);
                return (
                  <PermissionCell
                    key={detail.role.code}
                    roleCode={detail.role.code}
                    permission={permission}
                    mode={grant?.mode ?? "deny"}
                    thresholdValue={thresholdDrafts[key] ?? ""}
                    isBusy={isBusy}
                    onModeChange={(nextMode) =>
                      onModeChange(detail.role.code, permission, nextMode)
                    }
                    onThresholdChange={(value) => onThresholdChange(key, value)}
                    onSaveThreshold={() => onSaveThreshold(detail.role.code, permission)}
                  />
                );
              })}
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Flex>
  );
}
