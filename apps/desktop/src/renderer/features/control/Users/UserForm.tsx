import { Box, Button, Card, Flex, Heading, Select, Text, TextField } from "@radix-ui/themes";
import type { RoleCode } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import { ROLE_OPTIONS, USERS_TEST_IDS as TEST_IDS } from "./constants";
import type { IUserFormProps } from "./types";

export function UserForm({ draft, isBusy, onChange, onSubmit, onCancel }: IUserFormProps) {
  const labels = uiText.controlAdmin.users;
  const roleLabels = uiText.controlAdmin.roles;
  const placeholders = uiText.controlAdmin.placeholders;
  const isEditing = draft.id !== undefined;

  return (
    <Card data-testid={TEST_IDS.form}>
      <Flex direction="column" gap="3">
        <Heading size="3">{isEditing ? labels.editTitle : labels.createTitle}</Heading>
        <Flex gap="3" wrap="wrap">
          <Box flexGrow="1">
            <Text as="label" size="2" weight="medium">
              {labels.name}
              <TextField.Root
                mt="1"
                placeholder={placeholders.name}
                data-testid={TEST_IDS.nameInput}
                value={draft.name}
                maxLength={60}
                onChange={(changeEvent) => onChange({ name: changeEvent.target.value })}
              />
            </Text>
          </Box>
          <Box>
            <Text as="div" size="2" weight="medium" mb="1">
              {labels.role}
            </Text>
            <Select.Root
              value={draft.role}
              onValueChange={(nextRole) => onChange({ role: nextRole as RoleCode })}
            >
              <Select.Trigger data-testid={TEST_IDS.roleSelect} aria-label={labels.role} />
              <Select.Content>
                {ROLE_OPTIONS.map((roleCode) => (
                  <Select.Item key={roleCode} value={roleCode}>
                    {roleLabels[roleCode]}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
          </Box>
          {!isEditing && (
            <Box>
              <Text as="label" size="2" weight="medium">
                {labels.pin}
                <TextField.Root
                  mt="1"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder={placeholders.pin}
                  data-testid={TEST_IDS.pinInput}
                  value={draft.pin}
                  onChange={(changeEvent) =>
                    onChange({ pin: changeEvent.target.value.replace(/\D/g, "") })
                  }
                />
              </Text>
            </Box>
          )}
        </Flex>
        <Flex gap="3" wrap="wrap">
          <Box>
            <Text as="label" size="2" weight="medium">
              {labels.discountPercent}
              <TextField.Root
                mt="1"
                inputMode="decimal"
                placeholder={placeholders.percent}
                data-testid={TEST_IDS.discountPercentInput}
                value={draft.discountPercent}
                onChange={(changeEvent) => onChange({ discountPercent: changeEvent.target.value })}
              />
            </Text>
          </Box>
          <Box>
            <Text as="label" size="2" weight="medium">
              {labels.discountRupees}
              <TextField.Root
                mt="1"
                inputMode="decimal"
                placeholder={placeholders.rupees}
                data-testid={TEST_IDS.discountRupeesInput}
                value={draft.discountRupees}
                onChange={(changeEvent) => onChange({ discountRupees: changeEvent.target.value })}
              />
            </Text>
          </Box>
        </Flex>
        <Text size="1" color="gray">
          {labels.discountBlankHelp}
        </Text>
        <Flex gap="2">
          <Button data-testid={TEST_IDS.saveButton} disabled={isBusy} onClick={onSubmit}>
            {labels.save}
          </Button>
          <Button
            data-testid={TEST_IDS.cancelButton}
            variant="soft"
            color="gray"
            disabled={isBusy}
            onClick={onCancel}
          >
            {labels.cancel}
          </Button>
        </Flex>
      </Flex>
    </Card>
  );
}
