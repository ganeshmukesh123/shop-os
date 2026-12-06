import userEvent from "@testing-library/user-event";
import type { LabelsExportPdfInput, LabelsPrintInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { LabelPrint } from "./LabelPrint";
import { ITEM_CHOOSER_TEST_IDS } from "./components/ItemChooser/constants";
import { LABEL_ACTIONS_TEST_IDS } from "./components/LabelActions/constants";
import { LABEL_OPTIONS_TEST_IDS } from "./components/LabelOptions/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T081 (FR-ITM-013, quickstart 4 step 3): choose items, layout and kind; PDF or print. */
const ELBOW = buildItem({ id: "elbow", name: "Elbow 1 in" });
const TEE = buildItem({ id: "tee", name: "Tee 1 in" });

function renderLabels() {
  const fake = installFakeShopos({
    "items.list": () => ({ items: [ELBOW, TEE], total: 2 }),
    "system.pickPdfPath": () => ({ path: "/shop/labels.pdf" }),
    "labels.exportPdf": (input) => ({ filePath: input.filePath }),
    "labels.print": (input) => ({ printed: input.variantIds.length }),
  });
  const onDone = vi.fn();
  renderWithTheme(<LabelPrint onClose={vi.fn()} onDone={onDone} />);
  return { fake, onDone };
}

async function addBoth() {
  const text = uiText.labels;
  await userEvent.type(screen.getByTestId(ITEM_CHOOSER_TEST_IDS.searchInput), "1 in");
  await userEvent.click(
    await screen.findByTestIdWithRole(ITEM_CHOOSER_TEST_IDS.addButton, {
      role: "button",
      name: `${text.add}: Elbow 1 in`,
    }),
  );
  await userEvent.click(screen.getByTestId(ITEM_CHOOSER_TEST_IDS.addButton));
}

describe("LabelPrint (spec 002 T081)", () => {
  it("exports the chosen items' barcode labels on a 65-up sheet to the chosen PDF", async () => {
    const { fake, onDone } = renderLabels();
    await addBoth();

    await userEvent.click(screen.getByTestId(LABEL_ACTIONS_TEST_IDS.exportPdfButton));

    const sent = fake.calls.find((call) => call.commandName === "labels.exportPdf")!
      .input as LabelsExportPdfInput;
    expect(sent).toEqual({
      variantIds: ["elbow", "tee"],
      layout: "sheet65",
      kind: "barcode",
      filePath: "/shop/labels.pdf",
    });
    expect(onDone).toHaveBeenCalledWith(
      uiText.labels.exported.replace("{path}", "/shop/labels.pdf"),
    );
  });

  it("prints shelf tags one per label, and needs an item first", async () => {
    const { fake, onDone } = renderLabels();
    const text = uiText.labels;
    expect(screen.getByTestId(LABEL_ACTIONS_TEST_IDS.printButton).hasAttribute("disabled")).toBe(
      true,
    );
    await addBoth();

    await userEvent.click(screen.getByTestId(LABEL_OPTIONS_TEST_IDS.singleLayoutOption));
    await userEvent.click(screen.getByTestId(LABEL_OPTIONS_TEST_IDS.shelfTagOption));
    await userEvent.click(screen.getByTestId(LABEL_ACTIONS_TEST_IDS.printButton));

    const sent = fake.calls.find((call) => call.commandName === "labels.print")!
      .input as LabelsPrintInput;
    expect(sent).toEqual({ variantIds: ["elbow", "tee"], layout: "single", kind: "shelf" });
    expect(onDone).toHaveBeenCalledWith(text.printed.replace("{count}", "2"));
  });
});
