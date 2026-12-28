import {
  buildQueries,
  queries,
  queryAllByDisplayValue,
  queryAllByLabelText,
  queryAllByRole,
  queryAllByTestId,
  queryAllByText,
  within as withinElement,
  type ByRoleMatcher,
  type ByRoleOptions,
  type Matcher,
} from "@testing-library/react";

const describeArgument = (argument: unknown): string =>
  JSON.stringify(argument, (_key, value: unknown) =>
    value instanceof RegExp ? String(value) : value,
  );

/**
 * Queries that find an element by its test id AND by what the user sees in it. Use them when a test id
 * alone cannot tell the elements apart (one per bill line, per item row, per option), or when the test
 * must also check the words on screen: `getByTestIdWithText(SAVE_IDS.total, "Grand total: ₹240.00")`.
 * An element matches when it carries the test id and contains an element the ordinary query finds.
 */
function buildTestIdQueries<MatchQuery>(
  findMatches: (container: HTMLElement, matchQuery: MatchQuery) => HTMLElement[],
  matchKind: string,
) {
  const queryAllBy = (container: HTMLElement, testId: string, matchQuery: MatchQuery) => {
    const matches = findMatches(container, matchQuery);
    return queryAllByTestId(container, testId).filter((candidate) =>
      matches.some((match) => candidate.contains(match)),
    );
  };
  const describeQuery = (testId: string, matchQuery: MatchQuery) =>
    `test id "${testId}" with ${matchKind} ${describeArgument(matchQuery)}`;
  const [queryBy, getAllBy, getBy, findAllBy, findBy] = buildQueries(
    queryAllBy,
    (_container, testId, matchQuery) =>
      `Found several elements with ${describeQuery(testId, matchQuery)}`,
    (_container, testId, matchQuery) =>
      `Unable to find an element with ${describeQuery(testId, matchQuery)}`,
  );
  return { queryAllBy, queryBy, getAllBy, getBy, findAllBy, findBy };
}

const queryAllByTextOnly = (container: HTMLElement, text: Matcher) =>
  queryAllByText(container, text);
const withText = buildTestIdQueries<Matcher>(queryAllByTextOnly, "text");
/** A role query: the role, plus the options `queryByRole` takes (`name`, `checked`, ...). */
type RoleQuery = { role: ByRoleMatcher } & ByRoleOptions;
const queryAllByRoleQuery = (container: HTMLElement, { role, ...options }: RoleQuery) =>
  queryAllByRole(container, role, options);
const withRole = buildTestIdQueries<RoleQuery>(queryAllByRoleQuery, "role");
const queryAllByLabelOnly = (container: HTMLElement, label: Matcher) =>
  queryAllByLabelText(container, label);
const withLabel = buildTestIdQueries<Matcher>(queryAllByLabelOnly, "label");
const queryAllByValueOnly = (container: HTMLElement, value: Matcher) =>
  queryAllByDisplayValue(container, value);
const withValue = buildTestIdQueries<Matcher>(queryAllByValueOnly, "value");

const TEST_ID_QUERIES = {
  queryAllByTestIdWithText: withText.queryAllBy,
  queryByTestIdWithText: withText.queryBy,
  getAllByTestIdWithText: withText.getAllBy,
  getByTestIdWithText: withText.getBy,
  findAllByTestIdWithText: withText.findAllBy,
  findByTestIdWithText: withText.findBy,
  queryAllByTestIdWithRole: withRole.queryAllBy,
  queryByTestIdWithRole: withRole.queryBy,
  getAllByTestIdWithRole: withRole.getAllBy,
  getByTestIdWithRole: withRole.getBy,
  findAllByTestIdWithRole: withRole.findAllBy,
  findByTestIdWithRole: withRole.findBy,
  queryAllByTestIdWithLabel: withLabel.queryAllBy,
  queryByTestIdWithLabel: withLabel.queryBy,
  getAllByTestIdWithLabel: withLabel.getAllBy,
  getByTestIdWithLabel: withLabel.getBy,
  findAllByTestIdWithLabel: withLabel.findAllBy,
  findByTestIdWithLabel: withLabel.findBy,
  queryAllByTestIdWithValue: withValue.queryAllBy,
  queryByTestIdWithValue: withValue.queryBy,
  getAllByTestIdWithValue: withValue.getAllBy,
  getByTestIdWithValue: withValue.getBy,
  findAllByTestIdWithValue: withValue.findAllBy,
  findByTestIdWithValue: withValue.findBy,
};

const ALL_QUERIES = { ...queries, ...TEST_ID_QUERIES };

/** Testing Library's `within`, plus the test-id queries above. */
export const within = (element: HTMLElement) => withinElement(element, ALL_QUERIES);

/** Testing Library's `screen`, plus the test-id queries above. */
export const screen = within(document.body);
