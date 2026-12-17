import { Button, Flex, Text } from "@radix-ui/themes";
import { formatPaiseNoSymbol } from "@shopos/core";
import { StatusBadge } from "../../../../../../../../../shared/components/StatusBadge/StatusBadge";
import { ItemActionsMenu } from "../../../../../ItemActionsMenu";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import { cellLabel, cellStatuses, stockText } from "./cellWords";
import type { IFamilyGridCellProps } from "./types";
import { useCellKeys } from "./useCellKeys";

/**
 * One item of the family: price over stock, its status in words. Enter edits it, A adjusts its
 * stock, H shows its history; ⋯ (or the menu key) has every other action (FR-011).
 */
export function FamilyGridCell(props: IFamilyGridCellProps) {
  const { cell, item, handlers } = props;
  const { cellRef, isMenuOpen, setIsMenuOpen, runKey, returnFocusToCell } = useCellKeys(handlers);
  const isBelowZero = cell.stockMilli < 0;
  return (
    <Flex gap="1" align="center">
      <Button
        ref={cellRef}
        data-testid={TEST_IDS.cellButton}
        variant="soft"
        color={cell.isActive ? undefined : "gray"}
        size="2"
        data-row={props.row}
        data-column={props.column}
        autoFocus={props.isFocusedFirst}
        aria-label={cellLabel(cell, item, props.place)}
        onClick={handlers.onEdit}
        onKeyDown={runKey}
      >
        <Flex direction="column" align="start">
          <Text size="2">{formatPaiseNoSymbol(cell.pricePaise)}</Text>
          <Text size="1" color={isBelowZero ? "orange" : undefined}>
            {stockText(cell, item)}
          </Text>
        </Flex>
      </Button>
      {cellStatuses(cell).map((status) => (
        <StatusBadge key={status.word} role={status.role} label={status.word} />
      ))}
      <ItemActionsMenu
        {...handlers}
        item={item}
        isOpen={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        onCloseAutoFocus={returnFocusToCell}
        returnFocusRef={cellRef}
      />
    </Flex>
  );
}
