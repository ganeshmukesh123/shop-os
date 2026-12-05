import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LabelsExportPdfInput, LabelsPrintInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { LabelPrint } from "./LabelPrint";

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
  await userEvent.type(screen.getByRole("textbox", { name: text.findItem }), "1 in");
  await userEvent.click(await screen.findByRole("button", { name: `${text.add}: Elbow 1 in` }));
  await userEvent.click(screen.getByRole("button", { name: `${text.add}: Tee 1 in` }));
}

describe("LabelPrint (spec 002 T081)", () => {
  it("exports the chosen items' barcode labels on a 65-up sheet to the chosen PDF", async () => {
    const { fake, onDone } = renderLabels();
    await addBoth();

    await userEvent.click(screen.getByRole("button", { name: uiText.labels.exportPdf }));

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
    expect(screen.getByRole("button", { name: text.print }).hasAttribute("disabled")).toBe(true);
    await addBoth();

    await userEvent.click(screen.getByRole("radio", { name: text.layouts.single }));
    await userEvent.click(screen.getByRole("radio", { name: text.kinds.shelf }));
    await userEvent.click(screen.getByRole("button", { name: text.print }));

    const sent = fake.calls.find((call) => call.commandName === "labels.print")!
      .input as LabelsPrintInput;
    expect(sent).toEqual({ variantIds: ["elbow", "tee"], layout: "single", kind: "shelf" });
    expect(onDone).toHaveBeenCalledWith(text.printed.replace("{count}", "2"));
  });
});
