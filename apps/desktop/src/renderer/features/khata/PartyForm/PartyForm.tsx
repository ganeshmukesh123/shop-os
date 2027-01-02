import { useEffect, useState } from "react";
import { Button, Checkbox, Dialog, Flex, Select, Text, TextField } from "@radix-ui/themes";
import {
  paiseToInput,
  parseRupees,
  type IParty,
  type IPartyPhone,
  type IPartyWarning,
  type PartyType,
} from "@shopos/core";
import { call, messageOf } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { PARTY_FORM_TEST_IDS as TEST_IDS } from "./constants";

const PARTY_TYPES: readonly PartyType[] = [
  "customer",
  "contractor",
  "dealer",
  "distributor",
  "staff",
];

export interface IPartyFormProps {
  open: boolean;
  editingParty?: { party: IParty; phones: IPartyPhone[] } | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (party: IParty, warnings: IPartyWarning[]) => void;
}

export function PartyForm({ open, editingParty, onOpenChange, onSaved }: IPartyFormProps) {
  const labels = uiText.khata.form;
  const placeholders = uiText.khata.placeholders;
  const toast = useToast();

  const [name, setName] = useState("");
  const [partyType, setPartyType] = useState<PartyType>("customer");
  const [primaryPhone, setPrimaryPhone] = useState("");
  const [secondaryPhone, setSecondaryPhone] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [gstin, setGstin] = useState("");
  const [tierCode, setTierCode] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [creditDays, setCreditDays] = useState("");
  const [notes, setNotes] = useState("");
  const [transactionalConsent, setTransactionalConsent] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingParty) {
      const { party, phones } = editingParty;
      const primary = phones.find((row) => row.isPrimary) ?? phones[0];
      const secondary = phones.find((row) => row.id !== primary?.id);
      setName(party.name);
      setPartyType(party.type);
      setPrimaryPhone(primary?.phone ?? "");
      setSecondaryPhone(secondary?.phone ?? "");
      setAddress(party.address ?? "");
      setArea(party.area ?? "");
      setPinCode(party.pinCode ?? "");
      setGstin(party.gstin ?? "");
      setTierCode(party.tierCode);
      setCreditLimit(party.creditLimitPaise !== null ? paiseToInput(party.creditLimitPaise) : "");
      setCreditDays(party.creditDays !== null ? String(party.creditDays) : "");
      setNotes(party.notes ?? "");
    } else {
      setName("");
      setPartyType("customer");
      setPrimaryPhone("");
      setSecondaryPhone("");
      setAddress("");
      setArea("");
      setPinCode("");
      setGstin("");
      setTierCode("");
      setCreditLimit("");
      setCreditDays("");
      setNotes("");
      setTransactionalConsent(true);
      setMarketingConsent(false);
    }
  }, [open, editingParty]);

  const handleSubmit = async () => {
    setError(null);
    const phones: Array<{ phone: string; isPrimary: boolean }> = [];
    if (primaryPhone.trim()) phones.push({ phone: primaryPhone.trim(), isPrimary: true });
    if (secondaryPhone.trim()) {
      phones.push({ phone: secondaryPhone.trim(), isPrimary: phones.length === 0 });
    }

    let creditLimitPaise: number | null = null;
    if (creditLimit.trim()) {
      const parsed = parseRupees(creditLimit);
      if (parsed === null) {
        setError("Enter a valid credit limit in rupees.");
        return;
      }
      creditLimitPaise = parsed;
    }

    let parsedDays: number | null = null;
    if (creditDays.trim()) {
      const numericDays = Number.parseInt(creditDays.trim(), 10);
      if (!Number.isInteger(numericDays) || numericDays < 0 || numericDays > 365) {
        setError("Credit days must be between 0 and 365.");
        return;
      }
      parsedDays = numericDays;
    }

    setIsSaving(true);
    try {
      const commonFields = {
        type: partyType,
        name: name.trim(),
        phones,
        address: address.trim() || null,
        area: area.trim() || null,
        pinCode: pinCode.trim() || null,
        gstin: gstin.trim() || null,
        tierCode: tierCode.trim() || undefined,
        creditLimitPaise,
        creditDays: parsedDays,
        notes: notes.trim() || null,
      };
      const result = editingParty
        ? await call("parties.update", { id: editingParty.party.id, ...commonFields })
        : await call("parties.create", {
            ...commonFields,
            consent: { transactional: transactionalConsent, marketing: marketingConsent },
          });
      toast("success", labels.savedToast);
      onSaved(result.party, result.warnings);
      onOpenChange(false);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        maxWidth="520px"
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
      >
        <Dialog.Title>{editingParty ? labels.editTitle : labels.createTitle}</Dialog.Title>
        <DialogScrollBody>
          <Flex direction="column" gap="3" pt="2">
            {error && (
              <StatusMessage
                role="danger"
                label={uiText.status.error}
                testId={TEST_IDS.errorMessage}
              >
                {error}
              </StatusMessage>
            )}
            <Flex direction="column" gap="1">
              <Text as="label" size="2" weight="medium">
                {labels.name}
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.nameInput}
                placeholder={placeholders.name}
                value={name}
                onChange={(changeEvent) => setName(changeEvent.target.value)}
              />
            </Flex>
            <Flex direction="column" gap="1">
              <Text size="2" weight="medium">
                {labels.type}
              </Text>
              <Select.Root
                value={partyType}
                onValueChange={(value) => setPartyType(value as PartyType)}
              >
                <Select.Trigger data-testid={TEST_IDS.typeSelect} />
                <Select.Content>
                  {PARTY_TYPES.map((typeOption) => (
                    <Select.Item key={typeOption} value={typeOption}>
                      {uiText.khata.types[typeOption]}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </Flex>
            <Flex gap="3" wrap="wrap">
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.primaryPhone}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.primaryPhoneInput}
                  placeholder={placeholders.primaryPhone}
                  value={primaryPhone}
                  onChange={(changeEvent) => setPrimaryPhone(changeEvent.target.value)}
                />
              </Flex>
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.secondaryPhone}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.secondaryPhoneInput}
                  placeholder={placeholders.secondaryPhone}
                  value={secondaryPhone}
                  onChange={(changeEvent) => setSecondaryPhone(changeEvent.target.value)}
                />
              </Flex>
            </Flex>
            <Flex gap="3" wrap="wrap">
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.creditLimit}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.creditLimitInput}
                  placeholder={placeholders.creditLimit}
                  inputMode="decimal"
                  value={creditLimit}
                  onChange={(changeEvent) => setCreditLimit(changeEvent.target.value)}
                />
              </Flex>
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.creditDays}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.creditDaysInput}
                  placeholder={placeholders.creditDays}
                  inputMode="numeric"
                  value={creditDays}
                  onChange={(changeEvent) => setCreditDays(changeEvent.target.value)}
                />
              </Flex>
            </Flex>
            <Flex gap="3" wrap="wrap">
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.gstin}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.gstinInput}
                  placeholder={placeholders.gstin}
                  maxLength={15}
                  value={gstin}
                  onChange={(changeEvent) => setGstin(changeEvent.target.value)}
                />
              </Flex>
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.tier}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.tierInput}
                  placeholder={placeholders.tier}
                  value={tierCode}
                  onChange={(changeEvent) => setTierCode(changeEvent.target.value)}
                />
              </Flex>
            </Flex>
            <Flex gap="3" wrap="wrap">
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.area}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.areaInput}
                  placeholder={placeholders.area}
                  value={area}
                  onChange={(changeEvent) => setArea(changeEvent.target.value)}
                />
              </Flex>
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" size="2" weight="medium">
                  {labels.pinCode}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.pinCodeInput}
                  placeholder={placeholders.pinCode}
                  maxLength={6}
                  value={pinCode}
                  onChange={(changeEvent) => setPinCode(changeEvent.target.value)}
                />
              </Flex>
            </Flex>
            <Flex direction="column" gap="1">
              <Text as="label" size="2" weight="medium">
                {labels.address}
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.addressInput}
                placeholder={placeholders.address}
                value={address}
                onChange={(changeEvent) => setAddress(changeEvent.target.value)}
              />
            </Flex>
            <Flex direction="column" gap="1">
              <Text as="label" size="2" weight="medium">
                {labels.notes}
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.notesInput}
                placeholder={placeholders.notes}
                value={notes}
                onChange={(changeEvent) => setNotes(changeEvent.target.value)}
              />
            </Flex>
            {!editingParty && (
              <Flex direction="column" gap="2">
                <Text as="label" size="2">
                  <Flex align="center" gap="2">
                    <Checkbox
                      checked={transactionalConsent}
                      onCheckedChange={(checked) => setTransactionalConsent(checked === true)}
                    />
                    {labels.transactionalConsent}
                  </Flex>
                </Text>
                <Text as="label" size="2">
                  <Flex align="center" gap="2">
                    <Checkbox
                      checked={marketingConsent}
                      onCheckedChange={(checked) => setMarketingConsent(checked === true)}
                    />
                    {labels.marketingConsent}
                  </Flex>
                </Text>
              </Flex>
            )}
          </Flex>
        </DialogScrollBody>
        <Flex justify="end" gap="2" mt="3">
          <Button
            type="button"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.cancelButton}
            onClick={() => onOpenChange(false)}
          >
            {labels.cancel}
          </Button>
          <Button
            type="button"
            data-testid={TEST_IDS.saveButton}
            disabled={isSaving || !name.trim()}
            onClick={() => void handleSubmit()}
          >
            {labels.save}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
