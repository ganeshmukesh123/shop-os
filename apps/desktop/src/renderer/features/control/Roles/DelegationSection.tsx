import { Card, Checkbox, Flex, Heading, Text } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { DELEGABLE_KINDS, ROLES_TEST_IDS as TEST_IDS } from "./constants";
import type { IDelegationSectionProps } from "./types";

export function DelegationSection({
  delegatedKinds,
  isBusy,
  onToggleKind,
}: IDelegationSectionProps) {
  const delegationText = uiText.controlAdmin.delegation;

  return (
    <Card>
      <Flex direction="column" gap="3">
        <Heading size="4">{delegationText.title}</Heading>
        <Text size="2" color="gray">
          {delegationText.note}
        </Text>
        <Flex direction="column" gap="2">
          {DELEGABLE_KINDS.map((kind) => {
            const isChecked = delegatedKinds.includes(kind);
            const label = delegationText.kinds[kind] ?? kind;
            return (
              <Text as="label" size="2" key={kind}>
                <Flex gap="2" align="center">
                  <Checkbox
                    data-testid={TEST_IDS.delegationCheckbox}
                    checked={isChecked}
                    disabled={isBusy}
                    onCheckedChange={() => onToggleKind(kind)}
                  />
                  {label}
                </Flex>
              </Text>
            );
          })}
        </Flex>
      </Flex>
    </Card>
  );
}
