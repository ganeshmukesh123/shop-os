import { Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { FamilyGridCell } from "../FamilyGridCell";
import type { IFamilyGridSlotProps } from "./types";

/** One place in the grid: the item made in that row and column, or "None". */
export function FamilyGridSlot(props: IFamilyGridSlotProps) {
  const { cell, itemById } = props;
  const item = cell ? itemById.get(cell.variantId) : undefined;
  return cell && item ? (
    <FamilyGridCell
      cell={cell}
      item={item}
      place={props.place}
      row={props.row}
      column={props.column}
      isFocusedFirst={cell.variantId === props.firstFocusId}
      handlers={props.handlersFor(item)}
    />
  ) : (
    <Text data-testid={TEST_IDS.noItemText} size="1" color="gray">
      {uiText.familyRow.noItem}
    </Text>
  );
}
