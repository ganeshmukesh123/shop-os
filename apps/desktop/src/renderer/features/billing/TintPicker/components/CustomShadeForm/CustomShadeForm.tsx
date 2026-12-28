import { Flex, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { useCustomShade } from "../../hooks/useCustomShade";
import { ColorantLines } from "../ColorantLines";
import { ShadeFormActions } from "../ShadeFormActions";
import { ShadeLabelFields } from "../ShadeLabelFields";
import type { ICustomShadeFormProps } from "./types";

/** Name the shade, say whose it is, list the colorants in ml for one can, and save (T064). */
export function CustomShadeForm({
  baseVariantId,
  customerName,
  onSaved,
  onCancel,
}: ICustomShadeFormProps) {
  const text = uiText.bill.tintPicker.custom;
  const form = useCustomShade(baseVariantId, customerName, onSaved);
  return (
    <Flex direction="column" gap="3">
      <Text weight="bold">{text.title}</Text>
      <ShadeLabelFields form={form} />
      <ColorantLines form={form} />
      <ShadeFormActions
        error={form.error}
        errorId={form.errorId}
        isSaving={form.isSaving}
        onCancel={onCancel}
        onSave={() => void form.save()}
      />
    </Flex>
  );
}
