import { Button, Card, Flex, Heading, Table, Text, TextField } from "@radix-ui/themes";
import type { IUserProfile } from "@shopos/core";
import { StatusBadge } from "../../../shared/components/StatusBadge";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { formatDiscountSummary } from "../discountInputs";
import { USERS_TEST_IDS as TEST_IDS } from "./constants";
import { UserForm } from "./UserForm";
import { useUsers } from "./useUsers";

interface IResetPinCardProps {
  userName: string;
  pinValue: string;
  isBusy: boolean;
  onPinChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

function ResetPinCard(props: IResetPinCardProps) {
  const labels = uiText.controlAdmin.users;
  return (
    <Card>
      <Flex gap="3" align="end" wrap="wrap">
        <Text as="label" size="2" weight="medium">
          {labels.newPin} — {props.userName}
          <TextField.Root
            mt="1"
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder={uiText.controlAdmin.placeholders.pin}
            data-testid={TEST_IDS.resetPinInput}
            value={props.pinValue}
            onChange={(changeEvent) =>
              props.onPinChange(changeEvent.target.value.replace(/\D/g, ""))
            }
          />
        </Text>
        <Button
          data-testid={TEST_IDS.confirmResetPinButton}
          disabled={props.isBusy}
          onClick={props.onSubmit}
        >
          {labels.savePin}
        </Button>
        <Button variant="soft" color="gray" onClick={props.onCancel}>
          {labels.cancel}
        </Button>
      </Flex>
    </Card>
  );
}

interface IUserRowProps {
  user: IUserProfile;
  isBusy: boolean;
  onEdit: () => void;
  onResetPin: () => void;
  onToggleActive: () => void;
}

function UserRow({ user, isBusy, onEdit, onResetPin, onToggleActive }: IUserRowProps) {
  const labels = uiText.controlAdmin.users;
  const roleLabels = uiText.controlAdmin.roles;
  return (
    <Table.Row data-testid={TEST_IDS.userRow}>
      <Table.RowHeaderCell>{user.name}</Table.RowHeaderCell>
      <Table.Cell>{roleLabels[user.role]}</Table.Cell>
      <Table.Cell>
        {formatDiscountSummary(user.discountLimitBp, user.discountLimitPaise, labels.followsRole)}
      </Table.Cell>
      <Table.Cell>
        <StatusBadge
          testId={TEST_IDS.statusBadge}
          role={user.isActive ? "success" : "neutral"}
          label={user.isActive ? labels.active : labels.inactive}
        />
      </Table.Cell>
      <Table.Cell>
        <Flex gap="2" wrap="wrap">
          <Button size="1" variant="soft" data-testid={TEST_IDS.editButton} onClick={onEdit}>
            {labels.edit}
          </Button>
          <Button
            size="1"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.resetPinButton}
            onClick={onResetPin}
          >
            {labels.resetPin}
          </Button>
          <Button
            size="1"
            variant="soft"
            color={user.isActive ? "red" : "green"}
            data-testid={TEST_IDS.toggleActiveButton}
            disabled={isBusy}
            onClick={onToggleActive}
          >
            {user.isActive ? labels.deactivate : labels.activate}
          </Button>
        </Flex>
      </Table.Cell>
    </Table.Row>
  );
}

export function UsersScreen() {
  const labels = uiText.controlAdmin.users;
  const state = useUsers();

  if (!state.users) {
    return <Text data-testid={TEST_IDS.loadingText}>{uiText.common.loading}…</Text>;
  }

  const hasError = state.errorText.length > 0;
  const resetTarget = state.users.find((entry) => entry.id === state.resetUserId);

  return (
    <Flex direction="column" gap="4" data-testid={TEST_IDS.section}>
      <Flex justify="between" align="center">
        <Heading size="4">{labels.title}</Heading>
        <Button data-testid={TEST_IDS.addButton} onClick={state.startCreate}>
          {labels.add}
        </Button>
      </Flex>
      {hasError && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
          {state.errorText}
        </StatusMessage>
      )}
      {state.draft && (
        <UserForm
          draft={state.draft}
          isBusy={state.isBusy}
          onChange={state.updateDraft}
          onSubmit={() => void state.saveDraft()}
          onCancel={state.cancelForm}
        />
      )}
      {resetTarget && (
        <ResetPinCard
          userName={resetTarget.name}
          pinValue={state.resetPinText}
          isBusy={state.isBusy}
          onPinChange={state.setResetPinText}
          onSubmit={() => void state.submitResetPin()}
          onCancel={state.cancelResetPin}
        />
      )}
      <Table.Root variant="surface" size="2">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{labels.name}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{labels.role}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{labels.discountRupees}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>{uiText.bills.status}</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {state.users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              isBusy={state.isBusy}
              onEdit={() => state.startEdit(user)}
              onResetPin={() => state.startResetPin(user.id)}
              onToggleActive={() => void state.toggleActive(user)}
            />
          ))}
        </Table.Body>
      </Table.Root>
    </Flex>
  );
}
