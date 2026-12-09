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
 * its stock, H shows its history; the menu key or a right-click opens every other action (FR-011).
 * No ⋯ button in the cell (design board 2).
 */
export function FamilyGridCell(props: IFamilyGridCellProps) {
  const { cell, item, handlers } = props;
  const { isMenuOpen, setIsMenuOpen, runKey, openMenuOnRightClick } = useCellKeys(handlers);
  return (
    <Flex gap="1" align="center" justify="end" className="shopos-grid-cell-slot">
      {cellStatuses(cell).map((status) => (
        <StatusBadge key={status.word} role={status.role} label={status.word} />
      ))}
      <Button
        data-testid={TEST_IDS.cellButton}
        variant="ghost"
        color="gray"
        highContrast
        size="2"
        data-row={props.row}
        data-column={props.column}
        autoFocus={props.isFocusedFirst}
        aria-label={cellLabel(cell, item, props.place)}
        onClick={handlers.onEdit}
        onKeyDown={runKey}
        onContextMenu={openMenuOnRightClick}
      >
        <CellFace cell={cell} item={item} />
      </Button>
      <ItemActionsMenu
        {...handlers}
        item={item}
        isOpen={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        isTriggerHidden
      />
    </Flex>
  );
}
