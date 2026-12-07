import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "./constants";
import { ItemListToolbar } from "./ItemListToolbar";

function renderToolbar(total = 2, itemTotal = total) {
  const onQueryChange = vi.fn();
  const onViewChange = vi.fn();
  renderWithTheme(
    <ItemListToolbar
      query=""
      onQueryChange={onQueryChange}
      total={total}
      itemTotal={itemTotal}
      view="byFamily"
      onViewChange={onViewChange}
    />,
  );
  return { onQueryChange, onViewChange };
}

const searchInput = () => screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput);

describe("ItemListToolbar (spec 021 FR-007)", () => {
  it("says what the search finds, and passes on what is typed", async () => {
    const { onQueryChange } = renderToolbar();

    await userEvent.type(searchInput(), "n");

    expect(searchInput().getAttribute("placeholder")).toBe("Search name, code or alias");
    expect(onQueryChange).toHaveBeenCalledWith("n");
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

  it("switches between By family and Flat list (spec 021 T030)", async () => {
    const { onViewChange } = renderToolbar();

    await userEvent.click(
      screen.getByTestIdWithRole(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption, {
        role: "radio",
        name: "Flat list",
      }),
    );

    expect(
      screen
        .getByTestIdWithRole(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption, {
          role: "radio",
          name: "By family",
        })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(onViewChange).toHaveBeenCalledWith("flat");
  });
});
