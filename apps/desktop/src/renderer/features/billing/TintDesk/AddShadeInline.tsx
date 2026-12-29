import { useId, useState } from "react";
import { Button, Card, Flex, Select, Text, TextField } from "@radix-ui/themes";
import type { IAddedTintShade, IBrand } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../shared/api/api";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { ISelectedShade } from "./types";

interface IAddShadeInlineProps {
  brands: readonly IBrand[];
  initialBrandId?: string;
  initialCode?: string;
  onSaved: (shade: ISelectedShade, notice?: string) => void;
  onCancel: () => void;
}

const toSelectedShade = (shade: IAddedTintShade): ISelectedShade => ({
  id: shade.id,
  brandName: shade.brandName,
  code: shade.code,
  name: shade.name,
});

function existingShadeFromError(caughtError: unknown): IAddedTintShade | undefined {
  const isDuplicateError = caughtError instanceof ApiError && caughtError.code === "SHADE_EXISTS";
  if (!isDuplicateError) {
    return undefined;
  }
  return (caughtError.details as { shade?: IAddedTintShade } | undefined)?.shade;
}

async function submitNewShade(
  input: { brandId: string; code: string; name: string },
  onSaved: (shade: ISelectedShade, notice?: string) => void,
): Promise<string | null> {
  const text = uiText.bill.tintDesk;
  try {
    const response = await call("tint.shades.add", {
      brandId: input.brandId,
      code: input.code,
      name: input.name.trim() || undefined,
    });
    onSaved(toSelectedShade(response.shade));
    return null;
  } catch (caughtError) {
    const existing = existingShadeFromError(caughtError);
    if (existing) {
      const notice = fillText(text.shadeAlreadyExisted, {
        shade: `${existing.brandName} ${existing.code}`,
      });
      onSaved(toSelectedShade(existing), notice);
      return null;
    }
    return messageOf(caughtError);
  }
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
  const codeId = useId();
  const nameId = useId();
  return (
    <>
      <Select.Root value={props.brandId} onValueChange={props.onBrandChange}>
        <Select.Trigger data-testid={TEST_IDS.addShadeBrandSelect} />
        <Select.Content>
          {props.brands.map((brand) => (
            <Select.Item key={brand.id} value={brand.id}>
              {brand.name}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <Flex gap="2">
        <Flex direction="column" gap="1" flexGrow="1">
          <Text as="label" htmlFor={codeId} size="2" weight="medium">
            {text.shadeCodeLabel}
          </Text>
          <TextField.Root
            id={codeId}
            data-testid={TEST_IDS.addShadeCodeInput}
            value={props.code}
            placeholder={text.shadeCodePlaceholder}
            onChange={(event) => props.onCodeChange(event.target.value)}
          />
        </Flex>
        <Flex direction="column" gap="1" flexGrow="1">
          <Text as="label" htmlFor={nameId} size="2" weight="medium">
            {text.shadeNameLabel}
          </Text>
          <TextField.Root
            id={nameId}
            data-testid={TEST_IDS.addShadeNameInput}
            value={props.name}
            placeholder={text.shadeNamePlaceholder}
            onChange={(event) => props.onNameChange(event.target.value)}
          />
        </Flex>
      </Flex>
    </>
  );
}

/** Inline counter form to add a missing shade without leaving the billing screen (spec 020 US3). */
export function AddShadeInline(props: IAddShadeInlineProps) {
  const text = uiText.bill.tintDesk;
  const [brandId, setBrandId] = useState(props.initialBrandId || props.brands[0]?.id || "");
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

  return (
    <Card>
      <Flex direction="column" gap="3">
        <Text size="2" weight="bold">
          {text.addShadeTitle}
        </Text>
        <ShadeFormFields
          brands={props.brands}
          brandId={brandId}
          code={code}
          name={name}
          onBrandChange={setBrandId}
          onCodeChange={setCode}
          onNameChange={setName}
        />
        {error && (
          <StatusMessage testId={TEST_IDS.addShadeError} role="danger" label={text.errorLabel}>
            {error}
          </StatusMessage>
        )}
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
            disabled={isSaving}
            onClick={() => void handleSave()}
          >
            {text.saveShadeButton}
          </Button>
        </Flex>
      </Flex>
    </Card>
  );
}
