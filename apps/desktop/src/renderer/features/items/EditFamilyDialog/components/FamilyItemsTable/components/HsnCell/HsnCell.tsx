import { Table } from "@radix-ui/themes";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS, HSN_MAX_LENGTH } from "../../constants";
import type { IHsnCellProps } from "../../types";
import { CellInput } from "../CellInput";

/** An item's HSN field: 4, 6 or 8 digits, or empty for none. */
export function HsnCell({ itemName, hsnText, problem, onChange }: IHsnCellProps) {
  return (
    <Table.Cell>
      <CellInput
        testId={TEST_IDS.hsnInput}
        label={fillText(uiText.editFamily.hsnLabel, { item: itemName })}
        value={hsnText}
        placeholder={uiText.placeholders.family.hsn}
        maxLength={HSN_MAX_LENGTH}
        problem={problem}
        onChange={onChange}
      />
    </Table.Cell>
  );
}
