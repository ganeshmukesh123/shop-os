import { uiText } from "../../../../../shared/text/strings";
import { CUSTOM_SHADE_ERROR_ID } from "../../constants";
import { missingShadeFields } from "../../hooks/useCustomShade";
import { LabelledField } from "../LabelledField";
import type { IShadeLabelFieldsProps } from "./types";

/** The shade's name, and whose it is: the customer and the site (T064). */
export function ShadeLabelFields({ form }: IShadeLabelFieldsProps) {
  const text = uiText.bill.tintPicker.custom;
  const { isNameMissing } = missingShadeFields(form.draft, form.error);
  return (
    <>
      <LabelledField
        label={text.name}
        value={form.draft.name}
        placeholder={uiText.placeholders.tint.shadeName}
        onChange={(name) => form.change({ name })}
        errorId={isNameMissing ? CUSTOM_SHADE_ERROR_ID : undefined}
      />
      <LabelledField
        label={text.customer}
        value={form.draft.customerLabel}
        placeholder={uiText.placeholders.tint.customer}
        onChange={(customerLabel) => form.change({ customerLabel })}
      />
      <LabelledField
        label={text.site}
        value={form.draft.siteLabel}
        placeholder={uiText.placeholders.tint.site}
        onChange={(siteLabel) => form.change({ siteLabel })}
      />
    </>
  );
}
