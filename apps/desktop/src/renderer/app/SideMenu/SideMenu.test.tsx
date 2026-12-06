import { Theme } from "@radix-ui/themes";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../tests/helpers/testIdQueries";
import { RADIX_THEME_SETTINGS } from "../../shared/theme/constants";
import type { Route } from "../App/types";
import { SIDE_MENU_TEST_IDS } from "./constants";
import { SideMenu } from "./SideMenu";

interface IMenuOptions {
  isCollapsed?: boolean;
  route?: Route;
  needsCorrectionCount?: number;
}

/** The menu on its own: New bill open and 3 items needing correction, unless a test says otherwise. */
function renderMenu({
  isCollapsed = false,
  route = "bill",
  needsCorrectionCount = 3,
}: IMenuOptions = {}) {
  const onNavigate = vi.fn();
  const onToggle = vi.fn();
  const view = renderWithTheme(
    <SideMenu
      isCollapsed={isCollapsed}
      route={route}
      needsCorrectionCount={needsCorrectionCount}
      onNavigate={onNavigate}
      onToggle={onToggle}
    />,
  );
  const menu = screen.getByTestId(SIDE_MENU_TEST_IDS.nav);
  return { menu, onNavigate, onToggle, view };
}

/** Accessibility check: every entry's and the toggle's accessible name (shopos-testing 4b, rule 6). */
const entryNames = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("button")
    .map((entry) => entry.getAttribute("aria-label"));

describe("SideMenu expanded (as today; spec 019 T004)", () => {
  it("lists the five screens in order, then the toggle", () => {
    const { menu } = renderMenu({ needsCorrectionCount: 0 });

    expect(entryNames(menu)).toEqual([
      "Items",
      "New bill",
      "Bills",
      "Tinting",
      "Settings",
      "Collapse menu",
    ]);
  });

  it("marks only the open screen as the current page, drawn solid", () => {
    const { menu } = renderMenu({ route: "bills" });

    const current = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      current: "page",
    });

    expect(current.getAttribute("aria-label")).toBe("Bills");
    expect(current.className).toContain("rt-variant-solid");
    expect(
      within(menu).getAllByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        current: "page",
      }),
    ).toHaveLength(1);
  });

  it("shows the screen names and the correction count in words", () => {
    const { menu } = renderMenu();

    expect(within(menu).getByText("Shop OS")).toBeTruthy();
    expect(within(menu).getByText("Bills")).toBeTruthy();
    expect(
      within(menu).getByTestIdWithText(SIDE_MENU_TEST_IDS.countBadge, "3 Needs correction")
        .className,
    ).toContain("rt-high-contrast");
  });

  it("puts the count on its own line under Items, so it stays inside the menu", () => {
    const { menu } = renderMenu();

    const items = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Items, 3 Needs correction",
    });

    expect(items.className).toContain("shopos-nav-button-stacked");
    expect(
      within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        name: "Bills",
      }).className,
    ).not.toContain("shopos-nav-button-stacked");
  });

  it("opens a screen when its entry is clicked", async () => {
    const { menu, onNavigate } = renderMenu();

    await userEvent.click(
      within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        name: "Bills",
      }),
    );

    expect(onNavigate).toHaveBeenCalledWith("bills");
  });
});

describe("SideMenu collapsed to a rail (spec 019 US1)", () => {
  it("keeps every screen's name for screen readers but shows no name text", () => {
    const { menu } = renderMenu({ needsCorrectionCount: 0, isCollapsed: true });

    expect(entryNames(menu)).toEqual([
      "Items",
      "New bill",
      "Bills",
      "Tinting",
      "Settings",
      "Expand menu",
    ]);
    expect(within(menu).queryByText("Bills")).toBeNull();
  });

  it("keeps the title's place with a short mark, so the entries do not move up", () => {
    const { menu, view } = renderMenu();
    const expandedTitle = within(menu).getByTestId(SIDE_MENU_TEST_IDS.titleText);

    view.rerender(
      <Theme appearance="light" {...RADIX_THEME_SETTINGS}>
        <SideMenu
          isCollapsed
          route="bill"
          needsCorrectionCount={3}
          onNavigate={vi.fn()}
          onToggle={vi.fn()}
        />
      </Theme>,
    );

    const collapsedTitle = within(menu).getByTestId(SIDE_MENU_TEST_IDS.titleText);
    expect(collapsedTitle).toBe(expandedTitle);
    expect(collapsedTitle.textContent).toBe("SO");
    expect(collapsedTitle.getAttribute("title")).toBe("Shop OS");
  });

  it("keeps the same space above the entries in both states", () => {
    const expandedMenu = renderMenu().menu;
    const expandedPaddingTop = expandedMenu.className.match(/rt-r-py-\d/)?.[0];
    expandedMenu.remove();

    const collapsedMenu = renderMenu({ isCollapsed: true }).menu;

    expect(expandedPaddingTop).toBe("rt-r-py-3");
    expect(collapsedMenu.className).toContain("rt-r-py-3");
  });

  it("shows the screen's name in a tooltip when an entry gets the keyboard focus", async () => {
    renderMenu({ isCollapsed: true });

    await userEvent.tab();
    await userEvent.tab();

    expect((await screen.findByRole("tooltip")).textContent).toBe("New bill");
  });

  it("shows no tooltip on an expanded entry, where the name is already visible", async () => {
    renderMenu();

    await userEvent.tab();
    await userEvent.tab();

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("still opens a screen from its symbol", async () => {
    const { menu, onNavigate } = renderMenu({ isCollapsed: true });

    await userEvent.click(
      within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        name: "Tinting",
      }),
    );

    expect(onNavigate).toHaveBeenCalledWith("tinting");
  });

  it("toggles from the button at its foot", async () => {
    const { menu, onToggle } = renderMenu({ isCollapsed: true });

    await userEvent.click(within(menu).getByTestId(SIDE_MENU_TEST_IDS.toggleButton));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("keeps the same button, and so the focus, when it collapses (spec edge case)", () => {
    const { menu, view } = renderMenu();
    const bills = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Bills",
    });
    bills.focus();

    view.rerender(
      <Theme appearance="light" {...RADIX_THEME_SETTINGS}>
        <SideMenu
          isCollapsed
          route="bill"
          needsCorrectionCount={3}
          onNavigate={vi.fn()}
          onToggle={vi.fn()}
        />
      </Theme>,
    );

    expect(
      within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        name: "Bills",
      }),
    ).toBe(bills);
    expect(document.activeElement).toBe(bills);
  });
});

describe("SideMenu collapsed: current screen and count (spec 019 US2)", () => {
  it("marks the open screen as the current page in the rail too", () => {
    const { menu } = renderMenu({ isCollapsed: true, route: "items" });

    const current = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      current: "page",
    });

    expect(current.getAttribute("aria-label")).toBe("Items, 3 Needs correction");
  });

  it("shows the count as a number on Items, with its words in the name and tooltip", async () => {
    const { menu } = renderMenu({ isCollapsed: true });
    const items = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Items, 3 Needs correction",
    });

    items.focus();

    expect(
      within(items).getByTestIdWithText(SIDE_MENU_TEST_IDS.countBadge, "3").className,
    ).toContain("rt-variant-solid");
    expect((await screen.findByRole("tooltip")).textContent).toBe("Items, 3 Needs correction");
  });

  it("puts the number under the symbol, as tall as the expanded Items, so nothing below moves", () => {
    const { menu } = renderMenu({ isCollapsed: true });

    const items = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Items, 3 Needs correction",
    });

    expect(items.className).toContain("shopos-nav-button-stacked");
    expect(items.querySelector(".shopos-nav-symbol")).toBeTruthy();
  });

  it("shows no count when no item needs correction", () => {
    const { menu } = renderMenu({ isCollapsed: true, needsCorrectionCount: 0 });

    const items = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Items",
    });

    expect(items.textContent).toBe("");
  });

  it("caps a long count at 99+ and keeps the full number in the name", () => {
    const { menu } = renderMenu({ isCollapsed: true, needsCorrectionCount: 128 });

    const items = within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Items, 128 Needs correction",
    });

    expect(within(items).getByTestIdWithText(SIDE_MENU_TEST_IDS.countBadge, "99+")).toBeTruthy();
  });
});
