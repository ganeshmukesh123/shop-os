import { Button, Flex } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../../../../../shared/components/StatusBadge/StatusBadge";
import { ItemActionsMenu } from "../../../../../ItemActionsMenu";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { CellFace } from "./components/CellFace";
import { cellLabel, cellStatuses } from "./cellWords";
import type { IFamilyGridCellProps } from "./types";
import { useCellMenu } from "./useCellMenu";

/**
 * One item of the family: "₹320.00" over "6 pcs", its status in words. A click (or Enter) edits
 * it; a right-click opens Adjust stock and every other action (FR-011). No ⋯ button in the cell
 * and no single-key shortcuts (design board 2; owner, 2026-12-07).
 */
export function FamilyGridCell(props: IFamilyGridCellProps) {
  const { cell, item, handlers } = props;
  const { isMenuOpen, setIsMenuOpen, openMenuOnRightClick } = useCellMenu();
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
        autoFocus={props.isFocusedFirst}
        aria-label={cellLabel(cell, item, props.place)}
        onClick={handlers.onEdit}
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
