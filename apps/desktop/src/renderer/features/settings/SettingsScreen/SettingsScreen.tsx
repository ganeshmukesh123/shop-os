import { useState } from "react";
import { Box, Button, Flex, Heading, Separator, Tabs, Text, TextField } from "@radix-ui/themes";
import { LAYOUT } from "../../../shared/constants/layout";
import { ThemePicker } from "../../../shared/theme/ThemePicker";
import { useThemePreference } from "../../../shared/theme/useThemePreference";
import { uiText } from "../../../shared/text/strings";
import { useRoleAccess } from "../../control/AccessGate";
import { AuditViewer } from "../../control/AuditViewer";
import { CashSession } from "../../control/CashSession";
import { DayClose } from "../../control/DayClose";
import { ProblemReportsList } from "../../control/ProblemReport";
import { PartyList } from "../../khata/PartyList";
import { RolesScreen } from "../../control/Roles";
import { UsersScreen } from "../../control/Users";
import { BackupSection } from "./components/BackupSection/BackupSection";
import { BillSettingsFields } from "./components/BillSettingsFields/BillSettingsFields";
import { isBillSettingsValid } from "./components/BillSettingsFields/billSettingsValidity";
import { RestoreBackupDialog } from "./components/RestoreBackupDialog/RestoreBackupDialog";
import { useRestoreBackup } from "./components/RestoreBackupDialog/useRestoreBackup";
import { ShopProfileFields } from "./components/ShopProfileFields/ShopProfileFields";
import { checkNumberTemplate } from "./numberTemplateCheck";
import { useSettingsScreen } from "./useSettingsScreen";
import { SETTINGS_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

function parseIdleMinutes(rawValue: string): number | undefined {
  const digits = rawValue.replace(/\D/g, "");
  if (digits === "") return undefined;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function SettingsScreen() {
  const { preference: themePreference, setPreference: setThemePreference } = useThemePreference();
  const { can } = useRoleAccess();
  const [cashRefreshKey, setCashRefreshKey] = useState(0);
  const settings = useSettingsScreen();
  const { shopProfile } = settings;
  const restoreBackup = useRestoreBackup(shopProfile, settings.toast);
  if (!shopProfile) return <Text data-testid={TEST_IDS.loadingText}>{uiText.common.loading}…</Text>;

  const canEditSettings = can("settings.edit");
  const canExportData = can("data.export");
  const canManageUsers = can("users.manage");
  const canViewAudit = can("report.profit");
  const canUseCash = can("payment.receive") || can("report.profit");
  const canUseParties = can("bill.create") || can("report.profit");
  const showBackupSection = canEditSettings || canExportData;
  const templateCheck = checkNumberTemplate(shopProfile, new Date());
  const idleMinutes = shopProfile.idleLockMinutes ?? 5;
  const isIdleValid = idleMinutes >= 1 && idleMinutes <= 60;
  const canSave =
    templateCheck.ok &&
    !!shopProfile.name.trim() &&
    isBillSettingsValid(shopProfile) &&
    isIdleValid;
  const tabLabels = uiText.controlAdmin.tabs;
  const idleLabels = uiText.controlAdmin.idleLock;

  return (
    <Flex direction="column" gap="3" maxWidth={LAYOUT.pageWide}>
      <Heading data-testid={TEST_IDS.titleHeading} size="6">
        {uiText.settings.title}
      </Heading>
      <Tabs.Root defaultValue="shop">
        <Tabs.List>
          <Tabs.Trigger data-testid={TEST_IDS.shopTab} value="shop">
            {tabLabels.shop}
          </Tabs.Trigger>
          {canManageUsers && (
            <Tabs.Trigger data-testid={TEST_IDS.usersTab} value="users">
              {tabLabels.users}
            </Tabs.Trigger>
          )}
          {canManageUsers && (
            <Tabs.Trigger data-testid={TEST_IDS.rolesTab} value="roles">
              {tabLabels.roles}
            </Tabs.Trigger>
          )}
          {canViewAudit && (
            <Tabs.Trigger data-testid={TEST_IDS.auditTab} value="audit">
              {tabLabels.audit}
            </Tabs.Trigger>
          )}
          {canUseCash && (
            <Tabs.Trigger data-testid={TEST_IDS.cashTab} value="cash">
              {tabLabels.cash}
            </Tabs.Trigger>
          )}
          {canManageUsers && (
            <Tabs.Trigger data-testid={TEST_IDS.reportsTab} value="reports">
              {tabLabels.reports}
            </Tabs.Trigger>
          )}
          {canUseParties && (
            <Tabs.Trigger data-testid={TEST_IDS.partiesTab} value="parties">
              {tabLabels.parties}
            </Tabs.Trigger>
          )}
        </Tabs.List>
        <Tabs.Content value="shop">
          <Flex direction="column" gap="3" pt="3" maxWidth={LAYOUT.pageNarrow}>
            {canEditSettings && (
              <>
                <Heading size="3">{uiText.settings.shop}</Heading>
                <ShopProfileFields
                  profile={shopProfile}
                  templateCheck={templateCheck}
                  onChange={settings.change}
                />
                <BillSettingsFields settings={shopProfile} onChange={settings.change} />
                <Box width={LAYOUT.seriesFieldWidth}>
                  <Text as="label" size="2" weight="medium">
                    {idleLabels.label}
                    <TextField.Root
                      mt="1"
                      inputMode="numeric"
                      placeholder={idleLabels.placeholder}
                      data-testid={TEST_IDS.idleLockInput}
                      value={String(idleMinutes)}
                      onChange={(changeEvent) =>
                        settings.change({
                          idleLockMinutes: parseIdleMinutes(changeEvent.target.value),
                        })
                      }
                    />
                  </Text>
                  <Text as="div" size="1" color="gray" mt="1">
                    {idleLabels.help}
                  </Text>
                </Box>
                <Flex>
                  <Button
                    data-testid={TEST_IDS.saveButton}
                    size="3"
                    onClick={() => void settings.save(shopProfile)}
                    disabled={!canSave}
                  >
                    {uiText.settings.save}
                  </Button>
                </Flex>
                <Separator size="4" my="3" />
              </>
            )}
            {showBackupSection && (
              <>
                <Heading size="3">{uiText.settings.backup}</Heading>
                <BackupSection
                  backupFolder={shopProfile.backupFolder}
                  status={settings.status}
                  isBackingUp={settings.isBackingUp}
                  canEditBackup={canEditSettings}
                  canExport={canExportData}
                  onChooseFolder={() => void settings.chooseFolder(shopProfile)}
                  onBackUpNow={() => void settings.backUpNow()}
                  onRestore={() => void restoreBackup.start()}
                />
                <Separator size="4" my="3" />
              </>
            )}
            <Heading size="3">{uiText.theme.title}</Heading>
            <ThemePicker preference={themePreference} onChange={setThemePreference} />
          </Flex>
        </Tabs.Content>
        {canManageUsers && (
          <Tabs.Content value="users">
            <Box pt="3">
              <UsersScreen />
            </Box>
          </Tabs.Content>
        )}
        {canManageUsers && (
          <Tabs.Content value="roles">
            <Box pt="3">
              <RolesScreen />
            </Box>
          </Tabs.Content>
        )}
        {canViewAudit && (
          <Tabs.Content value="audit">
            <Box pt="3">
              <AuditViewer />
            </Box>
          </Tabs.Content>
        )}
        {canUseCash && (
          <Tabs.Content value="cash">
            <Flex direction="column" gap="5" pt="3">
              <CashSession onChanged={() => setCashRefreshKey((key) => key + 1)} />
              <Separator size="4" />
              <DayClose refreshKey={cashRefreshKey} />
            </Flex>
          </Tabs.Content>
        )}
        {canManageUsers && (
          <Tabs.Content value="reports">
            <Box pt="3">
              <ProblemReportsList />
            </Box>
          </Tabs.Content>
        )}
        {canUseParties && (
          <Tabs.Content value="parties">
            <Box pt="3">
              <PartyList />
            </Box>
          </Tabs.Content>
        )}
      </Tabs.Root>
      <RestoreBackupDialog {...restoreBackup.dialog} />
    </Flex>
  );
}
