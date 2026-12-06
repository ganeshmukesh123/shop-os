import { Flex, RadioGroup, Switch, Text, TextField } from "@radix-ui/themes";
import { isValidTimeZone, type ReceiptWidth } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import {
  DOC_TITLE_MAX_LENGTH,
  PAPER_CHOICES,
  ZONE_ERROR_ID,
  ZONE_HELP_ID,
} from "./BillSettingsFields.constants";
import type { IBillSettingsFieldsProps } from "./BillSettingsFields.types";
import { BILL_SETTINGS_FIELDS_TEST_IDS as TEST_IDS } from "./constants";

/** The settings that shape every bill (FR-010a, FR-015a, FR-019a). Pure: the screen owns the state. */
export function BillSettingsFields({ settings, onChange }: IBillSettingsFieldsProps) {
  const text = uiText.settings;
  const isZoneUnknown = !isValidTimeZone(settings.timeZone);
  // While the error shows, a screen reader reads it with the field, not only the help.
  const zoneDescription = isZoneUnknown ? `${ZONE_HELP_ID} ${ZONE_ERROR_ID}` : ZONE_HELP_ID;
  return (
    <Flex direction="column" gap="3">
      <div>
        <Text as="div" size="2" weight="bold" mb="1">
          <label htmlFor="bill-doc-title">{text.docTitle}</label>
        </Text>
        <TextField.Root
          data-testid={TEST_IDS.titleInput}
          id="bill-doc-title"
          required
          aria-describedby="bill-doc-title-help"
          size="3"
          maxLength={DOC_TITLE_MAX_LENGTH}
          placeholder={uiText.placeholders.settings.docTitle}
          value={settings.docTitle}
          onChange={(changeEvent) => onChange({ docTitle: changeEvent.target.value })}
        />
        <Text as="div" id="bill-doc-title-help" size="1" color="gray" mt="1">
          {text.docTitleHelp}
        </Text>
      </div>

      <div>
        <Text as="label" size="2" weight="bold">
          <Flex gap="2" align="center">
            <Switch
              data-testid={TEST_IDS.roundOffSwitch}
              size="3"
              checked={settings.roundBillTotal}
              onCheckedChange={(isOn) => onChange({ roundBillTotal: isOn })}
            />
            {text.roundTotal}
          </Flex>
        </Text>
        <Text as="div" size="1" color="gray" mt="1">
          {text.roundTotalHelp}
        </Text>
      </div>

      <div>
        <Text as="div" size="2" weight="bold" mb="1">
          <label htmlFor="bill-time-zone">{text.timeZone}</label>
        </Text>
        <TextField.Root
          data-testid={TEST_IDS.timeZoneInput}
          id="bill-time-zone"
          required
          aria-invalid={isZoneUnknown}
          aria-describedby={zoneDescription}
          size="3"
          maxLength={64}
          placeholder={uiText.placeholders.settings.timeZone}
          value={settings.timeZone}
          onChange={(changeEvent) => onChange({ timeZone: changeEvent.target.value })}
        />
        <Text as="div" id={ZONE_HELP_ID} size="1" color="gray" mt="1">
          {text.timeZoneHelp}
        </Text>
      </div>
      {isZoneUnknown && (
        <div id={ZONE_ERROR_ID}>
          <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
            {text.timeZoneUnknown}
          </StatusMessage>
        </div>
      )}

      <div>
        <Text as="div" size="2" weight="bold" mb="1" id="paper-label">
          {text.width}
        </Text>
        <RadioGroup.Root
          aria-labelledby="paper-label"
          value={settings.receiptWidth}
          onValueChange={(chosenPaper) => onChange({ receiptWidth: chosenPaper as ReceiptWidth })}
        >
          {PAPER_CHOICES.map((paper) => (
            <RadioGroup.Item data-testid={TEST_IDS.paperOption} key={paper} value={paper}>
              {text.paper[paper]}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </Flex>
  );
}
