import userEvent from "@testing-library/user-event";
import type { ExceptionsListInput, ExceptionsResolveInput, IExceptionEvent } from "@shopos/core";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { DataIssuesDialog } from "./DataIssuesDialog";
import { DATA_ISSUES_DIALOG_TEST_IDS } from "./constants";
import { ISSUE_TABLE_TEST_IDS } from "./components/IssueTable/constants";
import { RESOLVE_CELL_TEST_IDS } from "./components/ResolveCell/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T052: data issues, open and resolved, resolved with a note. */
const SHARED_CODE: IExceptionEvent = {
  id: "issue-1",
  kind: "duplicate_barcode",
  subjectIds: ["elbow", "elbow-grey"],
  subjectNames: ["Elbow 1 inch", "Elbow grey"],
  detail: "8901234567890",
  status: "open",
  resolvedAt: null,
  resolutionNote: null,
  createdAt: Date.now(),
};
const RESOLVED: IExceptionEvent = {
  ...SHARED_CODE,
  id: "issue-2",
  detail: "8900000000001",
  status: "resolved",
  resolvedAt: Date.now(),
  resolutionNote: "Relabelled the grey one",
};

async function openIssues() {
  const fake = installFakeShopos({
    "exceptions.list": (input: ExceptionsListInput) => ({
      events: [SHARED_CODE, RESOLVED].filter((event) => event.status === input.status),
    }),
    "exceptions.resolve": () => ({ event: { ...SHARED_CODE, status: "resolved" } }),
  });
  renderWithTheme(<DataIssuesDialog onClose={vi.fn()} />);
  return fake;
}

describe("DataIssuesDialog (spec 002 T052)", () => {
  it("lists the open issue in words: shared barcode, the code and both items", async () => {
    await openIssues();

    const row = (await screen.findByTestId(ISSUE_TABLE_TEST_IDS.kindRowHeader)).closest("tr")!;
    expect(
      within(row).getByTestIdWithText(ISSUE_TABLE_TEST_IDS.detailCell, "8901234567890"),
    ).toBeTruthy();
    expect(
      within(row).getByTestIdWithText(ISSUE_TABLE_TEST_IDS.itemsCell, "Elbow 1 inch, Elbow grey"),
    ).toBeTruthy();
  });

  it("resolves an issue with a note and reloads", async () => {
    const fake = await openIssues();
    const row = (await screen.findByTestId(ISSUE_TABLE_TEST_IDS.kindRowHeader)).closest("tr")!;

    await userEvent.click(within(row).getByTestId(RESOLVE_CELL_TEST_IDS.resolveButton));
    await userEvent.type(within(row).getByTestId(RESOLVE_CELL_TEST_IDS.noteInput), "Relabelled");
    await userEvent.click(within(row).getByTestId(RESOLVE_CELL_TEST_IDS.markResolvedButton));

    const sent = fake.calls.find((call) => call.commandName === "exceptions.resolve")!
      .input as ExceptionsResolveInput;
    expect(sent).toEqual({ id: "issue-1", note: "Relabelled" });
    expect(
      fake.calls.filter((call) => call.commandName === "exceptions.list").length,
    ).toBeGreaterThan(1);
  });

  it("shows resolved issues with their note on the Resolved tab", async () => {
    await openIssues();

    // Radix Themes repeats a tab's label in a hidden span that keeps its width, so match the start
    await userEvent.click(await screen.findByTestId(DATA_ISSUES_DIALOG_TEST_IDS.resolvedTab));

    expect(
      await screen.findByTestIdWithText(
        RESOLVE_CELL_TEST_IDS.resolutionText,
        "Relabelled the grey one",
      ),
    ).toBeTruthy();
  });
});

describe("DataIssuesDialog says when the note is missing (issue 269)", () => {
  it("marks the empty note box after Mark resolved, and clears on edit", async () => {
    await openIssues();
    const row = (await screen.findByTestId(ISSUE_TABLE_TEST_IDS.kindRowHeader)).closest("tr")!;
    await userEvent.click(within(row).getByTestId(RESOLVE_CELL_TEST_IDS.resolveButton));
    const noteBox = () => within(row).getByTestId(RESOLVE_CELL_TEST_IDS.noteInput);
    expect(noteBox().getAttribute("aria-invalid")).toBeNull();

    await userEvent.click(within(row).getByTestId(RESOLVE_CELL_TEST_IDS.markResolvedButton));

    expect(errorSaidFor(noteBox())).toContain(uiText.dataIssues.noteRequired);
    await userEvent.type(noteBox(), "Fixed");
    expect(noteBox().getAttribute("aria-invalid")).toBeNull();
  });
});
