import { Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../shared/text/strings";
import { ITEM_TILES_TEST_IDS as TEST_IDS } from "../../constants";
import type { ITileLabelProps } from "./types";

/** A tile's words over its count; "Needs correction" carries ⚠ and the warning colour. */
export function TileLabel({ tile, isChosen, countText }: ITileLabelProps) {
  const isWarning = tile === "needsCorrection";
  const unchosenColor = isWarning ? "orange" : "gray";
  const labelColor = isChosen ? undefined : unchosenColor;
  return (
    <>
      <Text size="1" color={labelColor} trim="start">
        {isWarning && <span aria-hidden="true">{`${uiText.itemList.warningMark} `}</span>}
        {uiText.itemList.tiles[tile]}
      </Text>
      <Text
        data-testid={TEST_IDS.countText}
        size="5"
        weight="bold"
        color="gray"
        highContrast
        trim="end"
      >
        {countText}
      </Text>
    </>
  );
}
