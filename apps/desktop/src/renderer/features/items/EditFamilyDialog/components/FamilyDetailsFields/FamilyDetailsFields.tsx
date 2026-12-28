import { Flex, Text, TextField } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { hasPaintFields } from "../../../shared/familyFields";
import { LockedKindAndUnit } from "./components/LockedKindAndUnit";
import { LabelledSelect, namedOptions } from "../../../shared/LabelledSelect";
import { FAMILY_NAME_MAX_LENGTH } from "@shopos/core";
import { PaintSummary } from "./components/PaintSummary";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyDetailsFieldsProps } from "./types";

const FAMILY = uiText.family;

/**
 * The family's own fields in Edit family (spec 021 FR-013, FR-015): name, category and brand to
 * change; kind and unit read-only with why; paint and safety fields as saved.
 */
export function FamilyDetailsFields(props: IFamilyDetailsFieldsProps) {
  const { detail, form, lists } = props;

  const isPaint = hasPaintFields(detail.family.kind);
  return (
    <Flex direction="column" gap="3">
      <Text as="label" size="2" weight="bold">
        {FAMILY.name} *
        <TextField.Root
          data-testid={TEST_IDS.nameInput}
          mt="1"
          size="3"
          maxLength={FAMILY_NAME_MAX_LENGTH}
          aria-label={FAMILY.name}
          aria-required="true"
          placeholder={uiText.placeholders.family.name}
          value={form.name}
          onChange={(changeEvent) => props.onNameChange(changeEvent.target.value)}
        />
      </Text>
      <LockedKindAndUnit detail={detail} />
      <Flex gap="3">
        <LabelledSelect
          testIds={{ select: TEST_IDS.categorySelect }}
          label={FAMILY.category}
          value={form.categoryId}
          options={namedOptions(lists.categories)}
          onChange={props.onCategoryChange}
        />
        <LabelledSelect
          testIds={{ select: TEST_IDS.brandSelect }}
          label={FAMILY.brand}
          value={form.brandId}
          options={namedOptions(lists.brands)}
          onChange={props.onBrandChange}
        />
      </Flex>
      {detail.variants.length > 0 && <PaintSummary isPaint={isPaint} variants={detail.variants} />}
    </Flex>
  );
}
