import userEvent from "@testing-library/user-event";
import type {
  IFamilyDetail,
  VariantsSetBarcodesInput,
  VariantsSetSearchNamesInput,
} from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ItemNamesPanel } from "./ItemNamesPanel";
import { CODE_ROW_TEST_IDS } from "./components/CodeRow/constants";
import { ADD_ENTRY_TEST_IDS } from "./components/AddEntry/constants";
import { ITEM_NAMES_PANEL_TEST_IDS } from "./constants";
import { CODE_MESSAGES_TEST_IDS } from "./components/CodeMessages/constants";
import { SEARCH_NAME_LIST_TEST_IDS } from "./components/SearchNameList/constants";
import { BARCODE_LIST_TEST_IDS } from "./components/BarcodeList/constants";
import { fillText } from "../../../shared/text/fillText";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T049 (FR-007, EC-07): an item's search names and barcodes, with a shared-code warning. */
const ELBOW = buildItem({ id: "elbow", name: "Elbow 1 inch", familyId: "elbow-family" });
const DETAIL = {
  family: {} as IFamilyDetail["family"],
  variants: [],
  conversions: [],
  barcodes: [{ id: "code-1", variantId: "elbow", code: "OLD-1", source: "shop_label" }],
  searchNames: [{ id: "name-1", variantId: "elbow", name: "bend", language: "en", kind: "trade" }],
} satisfies IFamilyDetail;

function renderPanel(detail: IFamilyDetail = DETAIL) {
  const fake = installFakeShopos({
    "families.get": () => detail,
    "variants.setSearchNames": () => ({ searchNames: [] }),
    "variants.setBarcodes": () => ({
      barcodes: [],
      sharedWith: [{ code: "8901234567890", variantId: "elbow-grey", displayName: "Elbow grey" }],
    }),
  });
  renderWithTheme(<ItemNamesPanel item={ELBOW} onClose={vi.fn()} />);
  return fake;
}

async function chooseOption(
  selectTestId: string,
  optionTestId: string,
  label: string,
  optionName: string,
) {
  await userEvent.click(
    screen.getByTestIdWithRole(selectTestId, { role: "combobox", name: label }),
  );
  await userEvent.click(
    await screen.findByTestIdWithRole(optionTestId, { role: "option", name: optionName }),
  );
}

const sentInput = <TInput,>(fake: ReturnType<typeof renderPanel>, commandName: string) =>
  fake.calls.find((call) => call.commandName === commandName)?.input as TInput;

describe("ItemNamesPanel (spec 002 T049)", () => {
  it("shows the item's names with their language and kind pickers, and its codes with their source picker", async () => {
    renderPanel();

    expect(await screen.findByTestIdWithText(CODE_ROW_TEST_IDS.valueText, "bend")).toBeTruthy();
    const languagePicker = screen.getByTestIdWithRole(SEARCH_NAME_LIST_TEST_IDS.languageSelect, {
      role: "combobox",
      name: fillText(uiText.names.languageFor, { value: "bend" }),
    });
    const kindPicker = screen.getByTestIdWithRole(SEARCH_NAME_LIST_TEST_IDS.kindSelect, {
      role: "combobox",
      name: fillText(uiText.names.kindFor, { value: "bend" }),
    });
    const sourcePicker = screen.getByTestIdWithRole(BARCODE_LIST_TEST_IDS.sourceSelect, {
      role: "combobox",
      name: fillText(uiText.names.sourceFor, { value: "OLD-1" }),
    });

    expect(languagePicker.textContent).toBe(uiText.names.languages.en);
    expect(kindPicker.textContent).toBe(uiText.names.kinds.trade);
    expect(screen.getByTestIdWithText(CODE_ROW_TEST_IDS.valueText, "OLD-1")).toBeTruthy();
    expect(sourcePicker.textContent).toBe(uiText.names.sources.shop_label);
  });

  it("updates only the edited row when multiple names and barcodes exist", async () => {
    const twoRowDetail: IFamilyDetail = {
      ...DETAIL,
      searchNames: [
        { id: "name-1", variantId: "elbow", name: "bend", language: "en", kind: "trade" },
        { id: "name-2", variantId: "elbow", name: "kohni", language: "hinglish", kind: "alias" },
      ],
      barcodes: [
        { id: "code-1", variantId: "elbow", code: "OLD-1", source: "shop_label" },
        { id: "code-2", variantId: "elbow", code: "PACK-2", source: "manufacturer" },
      ],
    };
    const fake = renderPanel(twoRowDetail);
    await screen.findByTestIdWithText(CODE_ROW_TEST_IDS.valueText, "kohni");

    await chooseOption(
      SEARCH_NAME_LIST_TEST_IDS.languageSelect,
      SEARCH_NAME_LIST_TEST_IDS.languageOption,
      fillText(uiText.names.languageFor, { value: "kohni" }),
      uiText.names.languages.hi,
    );
    await chooseOption(
      SEARCH_NAME_LIST_TEST_IDS.kindSelect,
      SEARCH_NAME_LIST_TEST_IDS.kindOption,
      fillText(uiText.names.kindFor, { value: "kohni" }),
      uiText.names.kinds.spelling,
    );
    await chooseOption(
      BARCODE_LIST_TEST_IDS.sourceSelect,
      BARCODE_LIST_TEST_IDS.sourceOption,
      fillText(uiText.names.sourceFor, { value: "PACK-2" }),
      uiText.names.sources.shop_label,
    );
    await userEvent.click(screen.getByTestId(ITEM_NAMES_PANEL_TEST_IDS.saveButton));

    expect(sentInput<VariantsSetSearchNamesInput>(fake, "variants.setSearchNames")).toEqual({
      variantIds: ["elbow"],
      names: [
        { name: "bend", language: "en", kind: "trade" },
        { name: "kohni", language: "hi", kind: "spelling" },
      ],
    });
    expect(sentInput<VariantsSetBarcodesInput>(fake, "variants.setBarcodes")).toEqual({
      variantId: "elbow",
      barcodes: [
        { code: "OLD-1", source: "shop_label" },
        { code: "PACK-2", source: "shop_label" },
      ],
    });
  });

  it("saves an added name and code, then says which other item shares the code", async () => {
    const fake = renderPanel();
    await screen.findByTestIdWithText(CODE_ROW_TEST_IDS.valueText, "bend");

    await userEvent.type(
      screen.getByTestIdWithRole(ADD_ENTRY_TEST_IDS.input, {
        role: "textbox",
        name: uiText.names.newName,
      }),
      "nali",
    );
    await userEvent.click(
      screen.getByTestIdWithRole(ADD_ENTRY_TEST_IDS.addButton, {
        role: "button",
        name: uiText.names.addName,
      }),
    );
    await userEvent.type(
      screen.getByTestIdWithRole(ADD_ENTRY_TEST_IDS.input, {
        role: "textbox",
        name: uiText.names.newCode,
      }),
      "8901234567890",
    );
    await userEvent.click(
      screen.getByTestIdWithRole(ADD_ENTRY_TEST_IDS.addButton, {
        role: "button",
        name: uiText.names.addCode,
      }),
    );
    await userEvent.click(screen.getByTestId(ITEM_NAMES_PANEL_TEST_IDS.saveButton));

    expect(sentInput<VariantsSetSearchNamesInput>(fake, "variants.setSearchNames")).toEqual({
      variantIds: ["elbow"],
      names: [
        { name: "bend", language: "en", kind: "trade" },
        { name: "nali", language: "hinglish", kind: "alias" },
      ],
    });
    expect(sentInput<VariantsSetBarcodesInput>(fake, "variants.setBarcodes")).toEqual({
      variantId: "elbow",
      barcodes: [
        { code: "OLD-1", source: "shop_label" },
        { code: "8901234567890", source: "manufacturer" },
      ],
    });
    expect(
      await screen.findByTestIdWithText(
        CODE_MESSAGES_TEST_IDS.sharedMessage,
        uiText.names.sharedWith.replace("{code}", "8901234567890").replace("{items}", "Elbow grey"),
      ),
    ).toBeTruthy();
  });

  it("leaves out a removed name", async () => {
    const fake = renderPanel();
    await screen.findByTestIdWithText(CODE_ROW_TEST_IDS.valueText, "bend");

    await userEvent.click(
      screen.getByTestIdWithRole(CODE_ROW_TEST_IDS.removeButton, {
        role: "button",
        name: uiText.names.remove.replace("{value}", "bend"),
      }),
    );
    await userEvent.click(screen.getByTestId(ITEM_NAMES_PANEL_TEST_IDS.saveButton));

    expect(sentInput<VariantsSetSearchNamesInput>(fake, "variants.setSearchNames").names).toEqual(
      [],
    );
  });
});
