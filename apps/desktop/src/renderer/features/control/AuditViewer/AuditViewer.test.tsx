import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { AuditViewer, AUDIT_VIEWER_TEST_IDS as TEST_IDS } from "./index";

describe("AuditViewer (T039)", () => {
  it("shows before/after values side by side and verified chain status", async () => {
    installFakeShopos({
      "audit.list": () => ({
        total: 1,
        entries: [
          {
            seq: 5,
            action: "item.update",
            entityType: "item_variant",
            entityId: "item-1",
            userId: "owner-1",
            userName: "Shop Owner",
            deviceId: "dev-1",
            deviceTime: 1_770_000_000_000,
            beforeJson: '{"pricePaise":12000}',
            afterJson: '{"pricePaise":12500}',
            reason: null,
          },
        ],
      }),
      "audit.verify": () => ({ checked: 5 }),
    });
    renderWithTheme(<AuditViewer />);
    expect((await screen.findByTestId(TEST_IDS.chainBadge)).textContent).toBe("Chain verified");
    expect(screen.getByTestId(TEST_IDS.beforeCell).textContent).toBe('{"pricePaise":12000}');
    expect(screen.getByTestId(TEST_IDS.afterCell).textContent).toBe('{"pricePaise":12500}');
  });

  it("shows broken chain entry sequence when tamper is detected", async () => {
    installFakeShopos({
      "audit.list": () => ({ total: 0, entries: [] }),
      "audit.verify": () => ({ checked: 20, brokenAtSeq: 12 }),
    });
    renderWithTheme(<AuditViewer />);
    expect((await screen.findByTestId(TEST_IDS.chainBadge)).textContent).toBe(
      "Chain broken at entry 12",
    );
  });
});
