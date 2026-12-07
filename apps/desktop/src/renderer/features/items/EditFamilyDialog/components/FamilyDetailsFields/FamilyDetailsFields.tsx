import { Flex, Text, TextField } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { hasPaintFields } from "../../../FamilyForm/useFamilyForm/paintDraft";
import { LockedKindAndUnit } from "./components/LockedKindAndUnit";
import { NamedSelect } from "./components/NamedSelect";
import { PaintSummary } from "./components/PaintSummary";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS, MAX_NAME_LENGTH } from "./constants";
import type { IFamilyDetailsFieldsProps } from "./types";

const FAMILY = uiText.family;

/**
 * The family's own fields in Edit family (spec 021 FR-013, FR-015): name, category and brand to
 * change; kind and unit read-only with why; paint and safety fields as saved.
 */
export function FamilyDetailsFields(props: IFamilyDetailsFieldsProps) {
  const { detail, form, lists } = props;
  const firstItem = detail.variants[0];
  const isPaint = hasPaintFields(detail.family.kind) && firstItem !== undefined;
  return (
    <Flex direction="column" gap="3">
      <Text as="label" size="2" weight="bold">
        {FAMILY.name} *
        <TextField.Root
          data-testid={TEST_IDS.nameInput}
          mt="1"
          size="3"
          maxLength={MAX_NAME_LENGTH}
          aria-label={FAMILY.name}
          placeholder={uiText.placeholders.family.name}
          value={form.name}
          onChange={(changeEvent) => props.onNameChange(changeEvent.target.value)}
        />
      </Text>
      <LockedKindAndUnit detail={detail} />
      <Flex gap="3">
        <NamedSelect
          label={FAMILY.category}
          value={form.categoryId}
          options={lists.categories}
          onChange={props.onCategoryChange}
        />
        <NamedSelect
          label={FAMILY.brand}
          value={form.brandId}
          options={lists.brands}
          onChange={props.onBrandChange}
        />
      </Flex>
      {isPaint && <PaintSummary variant={firstItem} />}
    </Flex>
  );
}
