import { useId, useState } from "react";
import { Button, Card, Flex, Select, Text, TextField } from "@radix-ui/themes";
import type { IBrand } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import { submitNewShade } from "./submitNewShade";
import type { ISelectedShade } from "./types";

interface IAddShadeInlineProps {
  brands: readonly IBrand[];
  initialBrandId?: string;
  initialCode?: string;
  onSaved: (shade: ISelectedShade, notice?: string) => void;
  onCancel: () => void;
}

function AddShadeBrandSelect(props: {
  brands: readonly IBrand[];
  brandId: string;
  onBrandChange: (value: string) => void;
}) {
  return (
    <Select.Root value={props.brandId} onValueChange={props.onBrandChange}>
      <Select.Trigger data-testid={TEST_IDS.addShadeBrandSelect} />
      <Select.Content>
        {props.brands.map((brand) => (
          <Select.Item data-testid={TEST_IDS.addShadeBrandOption} key={brand.id} value={brand.id}>
            {brand.name}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

function LabeledField(props: {
  label: string;
  testId: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const fieldId = useId();
  return (
    <Flex direction="column" gap="1" flexGrow="1">
      <Text as="label" htmlFor={fieldId} size="2" weight="medium">
        {props.label}
      </Text>
      <TextField.Root
        id={fieldId}
        data-testid={props.testId}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </Flex>
  );
}

function ShadeFormFields(props: {
  brands: readonly IBrand[];
  brandId: string;
  code: string;
  name: string;
  onBrandChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onNameChange: (value: string) => void;
}) {
  const text = uiText.bill.tintDesk;
  return (
    <>
      <AddShadeBrandSelect
        brands={props.brands}
        brandId={props.brandId}
        onBrandChange={props.onBrandChange}
      />
      <Flex gap="2">
        <LabeledField
          label={text.shadeCodeLabel}
          testId={TEST_IDS.addShadeCodeInput}
          value={props.code}
          placeholder={text.shadeCodePlaceholder}
          onChange={props.onCodeChange}
        />
        <LabeledField
          label={text.shadeNameLabel}
          testId={TEST_IDS.addShadeNameInput}
          value={props.name}
          placeholder={text.shadeNamePlaceholder}
          onChange={props.onNameChange}
        />
      </Flex>
    </>
  );
}

function AddShadeActions(props: { isSaving: boolean; onCancel: () => void; onSave: () => void }) {
  const text = uiText.bill.tintDesk;
  return (
    <Flex gap="2" justify="end">
      <Button
        data-testid={TEST_IDS.cancelShadeButton}
        type="button"
        variant="soft"
        color="gray"
        onClick={props.onCancel}
      >
        {text.cancelShadeButton}
      </Button>
      <Button
        data-testid={TEST_IDS.saveShadeButton}
        type="button"
        disabled={props.isSaving}
        onClick={props.onSave}
      >
        {text.saveShadeButton}
      </Button>
    </Flex>
  );
}

function useAddShadeForm(props: IAddShadeInlineProps) {
  const text = uiText.bill.tintDesk;
  const [chosenBrandId, setChosenBrandId] = useState<string | null>(null);
  const brandId = chosenBrandId ?? (props.initialBrandId || props.brands[0]?.id || "");
  const [code, setCode] = useState(props.initialCode ?? "");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (brandId.length === 0) {
      setError(text.shadeBrandRequired);
      return;
    }
    setError(null);
    setIsSaving(true);
    setError(await submitNewShade({ brandId, code, name }, props.onSaved));
    setIsSaving(false);
  };

  return { brandId, code, name, error, isSaving, setChosenBrandId, setCode, setName, handleSave };
}

/** Inline counter form to add a missing shade without leaving the billing screen (spec 020 US3). */
export function AddShadeInline(props: IAddShadeInlineProps) {
  const text = uiText.bill.tintDesk;
  const form = useAddShadeForm(props);
  return (
    <Card>
      <Flex direction="column" gap="3">
        <Text size="2" weight="bold">
          {text.addShadeTitle}
        </Text>
        <ShadeFormFields
          brands={props.brands}
          brandId={form.brandId}
          code={form.code}
          name={form.name}
          onBrandChange={form.setChosenBrandId}
          onCodeChange={form.setCode}
          onNameChange={form.setName}
        />
        {form.error && (
          <StatusMessage testId={TEST_IDS.addShadeError} role="danger" label={text.errorLabel}>
            {form.error}
          </StatusMessage>
        )}
        <AddShadeActions
          isSaving={form.isSaving}
          onCancel={props.onCancel}
          onSave={() => void form.handleSave()}
        />
      </Flex>
    </Card>
  );
}
