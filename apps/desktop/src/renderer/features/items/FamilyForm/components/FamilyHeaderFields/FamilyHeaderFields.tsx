import { LabelledSelect, namedOptions, NONE_OPTION as none } from "../../../shared/LabelledSelect";
import { Flex, Text, TextField } from "@radix-ui/themes";
import { FAMILY_NAME_MAX_LENGTH, FAMILY_KINDS, type FamilyKind } from "@shopos/core";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import type { IFamilyHeaderFieldsProps } from "./types";
import { FAMILY_HEADER_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** The family's name, kind, category, brand and unit (spec 002 T036). */
export function FamilyHeaderFields(props: IFamilyHeaderFieldsProps) {
  const text = uiText.family;

  return (
    <Flex direction="column" gap="3">
      <label>
        <Text as="div" size="2" weight="bold" mb="1">
          {text.name} *
        </Text>
        <TextField.Root
          data-testid={TEST_IDS.familyNameInput}
          size="3"
          autoFocus
          maxLength={FAMILY_NAME_MAX_LENGTH}
          aria-label={text.name}
          value={props.name}
          {...invalidFieldProps(Boolean(props.isNameInvalid && props.errorId), props.errorId ?? "")}
          placeholder={uiText.placeholders.family.name}
          onChange={(changeEvent) => props.setName(changeEvent.target.value)}
        />
      </label>
      <Flex gap="3">
        <LabelledSelect
          testIds={TEST_IDS}
          label={text.kind}
          value={props.kind}
          options={FAMILY_KINDS.map((kind) => ({ value: kind, label: text.kinds[kind] }))}
          onChange={(kind) => props.setKind(kind as FamilyKind)}
        />
        <LabelledSelect
          testIds={TEST_IDS}
          label={text.unit}
          value={props.unit}
          isInvalid={props.isUnitInvalid}
          errorId={props.errorId}
          options={[none, ...props.units.map((unit) => ({ value: unit.code, label: unit.label }))]}
          onChange={props.setUnit}
        />
      </Flex>
      <Flex gap="3">
        <LabelledSelect
          testIds={TEST_IDS}
          label={text.category}
          value={props.categoryId}
          options={namedOptions(props.categories)}
          onChange={props.setCategoryId}
        />
        <LabelledSelect
          testIds={TEST_IDS}
          label={text.brand}
          value={props.brandId}
          options={namedOptions(props.brands)}
          onChange={props.setBrandId}
        />
      </Flex>
    </Flex>
  );
}
