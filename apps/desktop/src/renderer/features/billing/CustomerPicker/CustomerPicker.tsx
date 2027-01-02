import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  Flex,
  Select,
  Separator,
  Text,
  TextField,
} from "@radix-ui/themes";
import { formatRupees, type IPartySearchRow, type PartyType } from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { LAYOUT } from "../../../shared/constants/layout";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { CUSTOMER_PICKER_TEST_IDS as TEST_IDS } from "./constants";

export interface IPickedCustomer {
  id: string;
  name: string;
  tierCode?: string;
}

interface ICustomerPickerProps {
  open: boolean;
  selectedPartyId?: string | null;
  onSelect: (customer: IPickedCustomer | null) => void;
  onClose: () => void;
}

const QUICK_ADD_TYPES: readonly PartyType[] = ["customer", "contractor", "dealer"];

/** Counter customer search and quick-add dialog (F7, spec 003 T028). */
export function CustomerPicker({ open, selectedPartyId, onSelect, onClose }: ICustomerPickerProps) {
  const text = uiText.advancedBilling.customerPicker;
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IPartySearchRow[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [partyType, setPartyType] = useState<PartyType>("customer");
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    call("parties.search", { query: query.trim() || undefined, limit: 20 })
      .then((res) => {
        if (active) setResults(res.parties);
      })
      .catch(() => {
        if (active) setResults([]);
      });
    return () => {
      active = false;
    };
  }, [open, query]);

  const handleQuickAdd = async () => {
    setError(null);
    const trimmedName = name.trim();
    const digits = phone.replace(/\D/g, "");
    if (!trimmedName || digits.length !== 10) {
      setError(text.nameAndPhoneRequired);
      return;
    }
    setIsCreating(true);
    try {
      const created = await call("parties.create", {
        type: partyType,
        name: trimmedName,
        phones: [{ phone: digits, isPrimary: true }],
        tierCode: partyType === "contractor" || partyType === "dealer" ? partyType : "retail",
        consent: { transactional: consent },
      });
      toast("success", fillText(text.createdToast, { name: created.party.name }));
      setName("");
      setPhone("");
      onSelect({
        id: created.party.id,
        name: created.party.name,
        tierCode: created.party.tierCode,
      });
      onClose();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <Dialog.Content
        data-testid={TEST_IDS.dialog}
        maxWidth={LAYOUT.restoreDialogWidth}
        className={DIALOG_FIXED_ENDS_CLASS}
      >
        <Dialog.Title>{text.title}</Dialog.Title>
        <DialogScrollBody>
          <Flex direction="column" gap="3">
            <Flex gap="2" align="center">
              <TextField.Root
                data-testid={TEST_IDS.searchInput}
                autoFocus
                size="3"
                value={query}
                placeholder={text.searchPlaceholder}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && results[0]) {
                    event.preventDefault();
                    onSelect({ id: results[0].id, name: results[0].name });
                    onClose();
                  }
                }}
              />
              {selectedPartyId && (
                <Button
                  data-testid={TEST_IDS.clearButton}
                  type="button"
                  variant="soft"
                  color="gray"
                  onClick={() => {
                    onSelect(null);
                    onClose();
                  }}
                >
                  {text.clearCustomer}
                </Button>
              )}
            </Flex>

            {results.length === 0 ? (
              <Text size="2" color="gray">
                {text.noMatches}
              </Text>
            ) : (
              <Flex direction="column" gap="1">
                {results.map((partyRow) => (
                  <Button
                    key={partyRow.id}
                    data-testid={TEST_IDS.partyRow}
                    type="button"
                    variant={partyRow.id === selectedPartyId ? "solid" : "soft"}
                    color={partyRow.id === selectedPartyId ? "blue" : "gray"}
                    onClick={() => {
                      onSelect({ id: partyRow.id, name: partyRow.name });
                      onClose();
                    }}
                  >
                    <Flex justify="between" align="center" width="100%" gap="2">
                      <Flex gap="2" align="center">
                        <Text weight="bold">{partyRow.name}</Text>
                        {partyRow.primaryPhone && <Text size="2">{partyRow.primaryPhone}</Text>}
                        <Badge variant="outline">{partyRow.type}</Badge>
                      </Flex>
                      {partyRow.balancePaise > 0 && (
                        <Text size="2">{formatRupees(partyRow.balancePaise)}</Text>
                      )}
                    </Flex>
                  </Button>
                ))}
              </Flex>
            )}

            <Separator size="4" />

            <Text size="3" weight="bold">
              {text.quickAddHeading}
            </Text>
            {error && (
              <StatusMessage
                testId={TEST_IDS.errorMessage}
                role="danger"
                label={uiText.status.error}
              >
                {error}
              </StatusMessage>
            )}
            <Flex gap="2" wrap="wrap">
              <label>
                <Text as="div" size="2" mb="1">
                  {text.nameLabel}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.quickAddNameInput}
                  value={name}
                  placeholder={text.namePlaceholder}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <label>
                <Text as="div" size="2" mb="1">
                  {text.phoneLabel}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.quickAddPhoneInput}
                  value={phone}
                  placeholder={text.phonePlaceholder}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </label>
              <div>
                <Text as="div" size="2" mb="1">
                  {text.typeLabel}
                </Text>
                <Select.Root
                  value={partyType}
                  onValueChange={(value) => setPartyType(value as PartyType)}
                >
                  <Select.Trigger data-testid={TEST_IDS.quickAddTypeSelect} />
                  <Select.Content>
                    {QUICK_ADD_TYPES.map((typeOption) => (
                      <Select.Item key={typeOption} value={typeOption}>
                        {text.types[typeOption as "customer" | "contractor" | "dealer"]}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Root>
              </div>
            </Flex>
            <Text as="label" size="2">
              <Flex gap="2" align="center">
                <Checkbox
                  data-testid={TEST_IDS.quickAddConsentCheckbox}
                  checked={consent}
                  onCheckedChange={(checked) => setConsent(Boolean(checked))}
                />
                {text.consentLabel}
              </Flex>
            </Text>
            <Flex justify="start">
              <Button
                data-testid={TEST_IDS.quickAddButton}
                type="button"
                loading={isCreating}
                onClick={() => void handleQuickAdd()}
              >
                {text.quickAddButton}
              </Button>
            </Flex>
          </Flex>
        </DialogScrollBody>
        <Flex justify="end" mt="3">
          <Button
            data-testid={TEST_IDS.closeButton}
            type="button"
            variant="soft"
            color="gray"
            onClick={onClose}
          >
            {text.close}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
