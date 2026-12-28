import { Flex, Heading, Tabs } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { ShadeLibrary } from "../ShadeLibrary";
import { TintCharges, useTintCharges } from "../TintCharges";
import { TINTING_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

/** Tint charges and the shade library (spec 002 T066). */
export function TintingScreen() {
  const text = uiText.tinting;
  // Radix Tabs unmounts the hidden tab, so the charges being edited live here, above the tabs
  const charges = useTintCharges();
  return (
    <Flex direction="column" gap="4">
      <Heading size="6">{text.title}</Heading>
      <Tabs.Root defaultValue="charges">
        <Tabs.List>
          <Tabs.Trigger data-testid={TEST_IDS.tintChargesTab} value="charges">
            {text.chargesTab}
          </Tabs.Trigger>
          <Tabs.Trigger data-testid={TEST_IDS.shadesTab} value="shades">
            {text.shadesTab}
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="charges">
          <TintCharges charges={charges} />
        </Tabs.Content>
        <Tabs.Content value="shades">
          <ShadeLibrary />
        </Tabs.Content>
      </Tabs.Root>
    </Flex>
  );
}
