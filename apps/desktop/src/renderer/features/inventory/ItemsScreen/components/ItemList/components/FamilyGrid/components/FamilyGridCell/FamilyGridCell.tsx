import { Button, Flex } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../../../../../shared/components/StatusBadge/StatusBadge";
import { ItemActionsMenu } from "../../../../../ItemActionsMenu";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { CellFace } from "./components/CellFace";
import { cellLabel, cellStatuses } from "./cellWords";
import type { IFamilyGridCellProps } from "./types";
import { useCellKeys } from "./useCellKeys";

/**
 * One item of the family: "₹320.00" over "6 pcs", its status in words. Enter edits it, A adjusts
 * its stock, H shows its history; the menu key, Shift+F10 or right-click opens other actions
 * (FR-011). No ⋯ button in the cell (design board 2).
 */
export function FamilyGridCell(props: IFamilyGridCellProps) {
  const { cell, item, handlers } = props;
  const { cellRef, runKey, openMenuOnRightClick, menuProps } = useCellKeys(handlers);
  return (
    <Flex gap="1" align="center" justify="end" className="shopos-grid-cell-slot">
      {cellStatuses(cell).map((status) => (
        <StatusBadge key={status.word} role={status.role} label={status.word} />
      ))}
      <Button
        ref={cellRef}
        data-testid={TEST_IDS.cellButton}
        variant="ghost"
        color="gray"
        highContrast
        size="2"
        data-row={props.row}
        data-column={props.column}
        data-variant-id={cell.variantId}
        autoFocus={props.isFocusedFirst}
        aria-label={cellLabel(cell, item, props.place)}
        aria-haspopup="menu"
        onClick={handlers.onEdit}
        onKeyDown={runKey}
        onContextMenu={openMenuOnRightClick}
      >
        <CellFace cell={cell} item={item} />
      </Button>
      <ItemActionsMenu {...handlers} {...menuProps} item={item} isTriggerHidden />
    </Flex>
  );
}
