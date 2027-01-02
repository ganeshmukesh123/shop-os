import { Button, Flex, Heading, Table, TextField } from "@radix-ui/themes";
import type { RoleCode } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import { ROLES_TEST_IDS as TEST_IDS } from "./constants";
import type { IRoleLimitDraft, IRoleLimitsSectionProps } from "./types";

interface IRoleLimitRowProps {
  roleCode: RoleCode;
  draft: IRoleLimitDraft;
  isBusy: boolean;
  onChange: (patch: Partial<IRoleLimitDraft>) => void;
  onSave: () => void;
}

function RoleLimitRow({ roleCode, draft, isBusy, onChange, onSave }: IRoleLimitRowProps) {
  const adminText = uiText.controlAdmin;
  const roleLabel = adminText.roles[roleCode];
  return (
    <Table.Row data-testid={TEST_IDS.limitRow}>
      <Table.RowHeaderCell>{roleLabel}</Table.RowHeaderCell>
      <Table.Cell>
        <TextField.Root
          size="2"
          inputMode="decimal"
          aria-label={`${roleLabel} ${adminText.roleGrid.percentColumn}`}
          placeholder={adminText.placeholders.percent}
          data-testid={TEST_IDS.discountPercentInput}
          value={draft.percent}
          onChange={(changeEvent) => onChange({ percent: changeEvent.target.value })}
        />
      </Table.Cell>
      <Table.Cell>
        <TextField.Root
          size="2"
          inputMode="decimal"
          aria-label={`${roleLabel} ${adminText.roleGrid.rupeesColumn}`}
          placeholder={adminText.placeholders.rupees}
          data-testid={TEST_IDS.discountRupeesInput}
          value={draft.rupees}
          onChange={(changeEvent) => onChange({ rupees: changeEvent.target.value })}
        />
      </Table.Cell>
      <Table.Cell>
        <Button
          size="1"
          variant="soft"
          data-testid={TEST_IDS.saveLimitsButton}
          disabled={isBusy}
          onClick={onSave}
        >
          {adminText.roleGrid.saveLimits}
        </Button>
      </Table.Cell>
    </Table.Row>
  );
}

export function RoleLimitsSection(props: IRoleLimitsSectionProps) {
  const { roles, limitDrafts, isBusy, onLimitChange, onSaveLimits } = props;
  const adminText = uiText.controlAdmin;

  return (
    <Flex direction="column" gap="2">
      <Heading size="4">{adminText.roleGrid.limitsTitle}</Heading>
      <Table.Root variant="surface" size="2">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{adminText.users.role}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{adminText.roleGrid.percentColumn}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{adminText.roleGrid.rupeesColumn}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {roles.map((detail) => (
            <RoleLimitRow
              key={detail.role.code}
              roleCode={detail.role.code}
              draft={limitDrafts[detail.role.code] ?? { percent: "", rupees: "" }}
              isBusy={isBusy}
              onChange={(patch) => onLimitChange(detail.role.code, patch)}
              onSave={() => onSaveLimits(detail.role.code)}
            />
          ))}
        </Table.Body>
      </Table.Root>
    </Flex>
  );
}
