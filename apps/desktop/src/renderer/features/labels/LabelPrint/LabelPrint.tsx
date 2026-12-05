import { Dialog, Flex } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { ItemChooser } from "./components/ItemChooser";
import { LabelActions } from "./components/LabelActions";
import { LabelOptions } from "./components/LabelOptions";
import { useLabelItems } from "./hooks/useLabelItems";
import { useLabelOutput } from "./hooks/useLabelOutput";
import type { ILabelPrintProps } from "./types";

/** Labels for chosen items: layout, kind, then a PDF or the printer (spec 002 T081). */
export function LabelPrint({ onClose, onDone }: ILabelPrintProps) {
  const text = uiText.labels;
  const items = useLabelItems();
  const output = useLabelOutput(
    items.chosen.map((item) => item.id),
    onDone,
  );
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content maxWidth="640px">
        <Dialog.Title>{text.title}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <Flex direction="column" gap="4">
          <ItemChooser items={items} />
          <LabelOptions output={output} />
          <LabelActions
            error={output.error}
            hasItems={items.chosen.length > 0}
            onExport={() => void output.exportPdf()}
            onPrint={() => void output.print()}
          />
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
