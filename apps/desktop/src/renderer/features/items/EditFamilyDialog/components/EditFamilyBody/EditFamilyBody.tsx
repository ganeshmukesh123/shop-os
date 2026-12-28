import { Flex, Separator, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { FamilyAttributeValues } from "../FamilyAttributeValues";
import { FamilyDetailsFields } from "../FamilyDetailsFields";
import { FamilyItemsTable } from "../FamilyItemsTable";
import type { IEditFamilyBodyProps } from "./types";

/** The form once the family is read (its details, values, then items); a word until then. */
export function EditFamilyBody({ edit, lists, hasLoadError }: IEditFamilyBodyProps) {
  const { detail, form } = edit;
  if (detail === null || form === null) {
    return hasLoadError ? null : (
      <Text size="2" color="gray">
        {uiText.editFamily.loading}
      </Text>
    );
  }
  return (
    <Flex direction="column" gap="4">
      <FamilyDetailsFields
        detail={detail}
        form={form}
        lists={lists}
        onNameChange={edit.setName}
        onCategoryChange={edit.setCategoryId}
        onBrandChange={edit.setBrandId}
      />
      <Separator size="4" />
      <FamilyAttributeValues
        detail={detail}
        newValuesText={form.newValuesText}
        isNoneNew={edit.isNoneNew}
        onNewValuesChange={edit.setNewValues}
        onShowCombinations={() => void edit.showCombinations()}
      />
      <FamilyItemsTable
        form={form}
        problems={edit.problems}
        onItemChange={edit.setItem}
        onNewRowChange={edit.setNewRow}
      />
    </Flex>
  );
}
