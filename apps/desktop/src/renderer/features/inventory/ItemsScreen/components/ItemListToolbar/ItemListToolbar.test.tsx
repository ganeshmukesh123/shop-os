import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "./constants";
import { ItemListToolbar } from "./ItemListToolbar";

function renderToolbar(total = 2, itemTotal = total) {
  const onQueryChange = vi.fn();
  const onViewChange = vi.fn();
  const onMoveIntoList = vi.fn();
  renderWithTheme(
    <>
      <input aria-label="Another field" />
      <ItemListToolbar
        query=""
        onQueryChange={onQueryChange}
        total={total}
        itemTotal={itemTotal}
        view="byFamily"
        onViewChange={onViewChange}
        onMoveIntoList={onMoveIntoList}
      />
    </>,
  );
  return { onQueryChange, onViewChange, onMoveIntoList };
}

const searchInput = () => screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput);

describe("ItemListToolbar (spec 021 FR-007)", () => {
  it("says what the search finds, and passes on what is typed", async () => {
    const { onQueryChange } = renderToolbar();

    await userEvent.type(searchInput(), "n");

    expect(searchInput().getAttribute("placeholder")).toBe("Search name, code or alias ( / )");
    expect(onQueryChange).toHaveBeenCalledWith("n");
  });

  it("moves the focus to the search on / when no field has it", async () => {
    renderToolbar();

    await userEvent.keyboard("/");

    expect(document.activeElement).toBe(searchInput());
  });

  it("leaves / as text while another field has the focus", async () => {
    renderToolbar();
    const otherField = screen.getByRole("textbox", { name: "Another field" });

    await userEvent.type(otherField, "1/2");

    expect(document.activeElement).toBe(otherField);
    expect((otherField as HTMLInputElement).value).toBe("1/2");
  });

  it("ignores Ctrl+/", async () => {
    renderToolbar();

    await userEvent.keyboard("{Control>}/{/Control}");

    expect(document.activeElement).not.toBe(searchInput());
  });

  it("counts the rows, one or many", () => {
    renderToolbar(1);

    expect(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).textContent).toBe("1 item");
  });

  it("says how many items the rows hold when a family row holds several", () => {
    renderToolbar(2, 5);

    expect(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).textContent).toBe(
      "5 items in 2 rows",
    );
  });

  it("says 1 row when the list is one family row", () => {
    renderToolbar(1, 4);

    expect(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).textContent).toBe(
      "4 items in 1 row",
    );
  });

  it("switches between By family and Flat list and moves into the list on ↓ (T030, SC-004)", async () => {
    const { onViewChange, onMoveIntoList } = renderToolbar();
    const viewRadio = (name: string) =>
      screen.getByTestIdWithRole(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption, { role: "radio", name });
    await userEvent.click(viewRadio("Flat list"));
    expect(viewRadio("By family").getAttribute("aria-checked")).toBe("true");
    expect(onViewChange).toHaveBeenCalledWith("flat");
    searchInput().focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onMoveIntoList).toHaveBeenCalled();
  });
});
