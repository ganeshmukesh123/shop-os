import { Box, Button, Flex, Text, TextField } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { formatDeviceDateTime } from "../../../../../shared/text/formatDeviceDateTime";
import { uiText } from "../../../../../shared/text/strings";
import { SettingsField } from "../SettingsField/SettingsField";
import type { IBackupSectionProps } from "./BackupSection.types";
import { BACKUP_SECTION_TEST_IDS as TEST_IDS } from "./constants";

/** The backup folder, when the last good backup was, and the Back up now and Restore buttons. */
export function BackupSection({
  backupFolder,
  status,
  isBackingUp,
  onChooseFolder,
  onBackUpNow,
  onRestore,
  canEditBackup = true,
  canExport = true,
}: IBackupSectionProps) {
  return (
    <>
      {canEditBackup && (
        <SettingsField label={uiText.settings.backupFolder}>
          <Flex gap="2">
            <Box flexGrow="1">
              <TextField.Root
                data-testid={TEST_IDS.folderInput}
                size="3"
                readOnly
                value={backupFolder}
                placeholder={uiText.settings.noFolderChosen}
              />
            </Box>
            <Button
              data-testid={TEST_IDS.chooseFolderButton}
              size="3"
              variant="soft"
              onClick={onChooseFolder}
            >
              {uiText.settings.choose}
            </Button>
          </Flex>
        </SettingsField>
      )}
      <Text data-testid={TEST_IDS.lastBackupText} size="2">
        {uiText.settings.lastBackup}:{" "}
        <b data-testid={TEST_IDS.lastBackupTimeText}>
          {status?.lastOkAt ? formatDeviceDateTime(status.lastOkAt) : uiText.settings.never}
        </b>
      </Text>
      {status?.lastError && (
        <StatusMessage
          testId={TEST_IDS.failedMessage}
          role="danger"
          label={uiText.settings.backupFailed}
        >
          {status.lastError}
        </StatusMessage>
      )}
      <Flex gap="3">
        {canExport && (
          <Button
            data-testid={TEST_IDS.backUpNowButton}
            size="3"
            onClick={onBackUpNow}
            loading={isBackingUp}
            disabled={!backupFolder}
          >
            {uiText.settings.runNow}
          </Button>
        )}
        {canEditBackup && (
          <Button
            data-testid={TEST_IDS.restoreButton}
            size="3"
            variant="soft"
            color="gray"
            onClick={onRestore}
          >
            {uiText.settings.restore}
          </Button>
        )}
      </Flex>
    </>
  );
}
