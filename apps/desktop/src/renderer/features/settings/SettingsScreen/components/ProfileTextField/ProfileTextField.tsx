import { TextField } from "@radix-ui/themes";
import { SettingsField } from "../SettingsField/SettingsField";
import type { IProfileTextFieldProps } from "./ProfileTextField.types";
import { PROFILE_TEXT_FIELD_TEST_IDS as TEST_IDS } from "./constants";

/** One labelled text box in the shop profile. It reports the new text, not the browser event. */
export function ProfileTextField({
  label,
  help,
  value,
  placeholder,
  maxLength,
  onTextChange,
}: IProfileTextFieldProps) {
  return (
    <SettingsField label={label} help={help}>
      <TextField.Root
        data-testid={TEST_IDS.input}
        size="3"
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(changeEvent) => onTextChange(changeEvent.target.value)}
      />
    </SettingsField>
  );
}
