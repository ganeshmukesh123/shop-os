import { it, expect } from "vitest";
import { canTransition, seedPermissions, permissionMode } from "../../src/control";
const request = { requestedAt: 10, requesterId: "a", kind: "cancel" } as const;
const owner = { id: "b", role: "owner" } as const;
const states = ["requested", "approved", "rejected", "expired", "consumed"] as const;
it.each([
  ["requested", ["approved", "rejected"], ["expired"]],
  ["approved", ["consumed"], ["expired"]],
  ["rejected", [], []],
  ["consumed", [], []],
  ["expired", [], []],
] as const)("checks every transition from %s before and at expiry", (status, before, after) => {
  const allowedAt = (now: number) =>
    states.filter((target) =>
      canTransition(
        { ...request, status },
        target,
        now,
        status === "approved" ? { ...owner, id: "a" } : owner,
      ),
    );
  expect(allowedAt(120009)).toEqual(before);
  expect(allowedAt(120010)).toEqual(after);
});
it("refuses a decision dated earlier than the request", () => {
  expect(canTransition({ ...request, status: "requested" }, "approved", 9, owner)).toBe(false);
});
it("separates delegated decisions from action rights", () => {
  const pending = { ...request, status: "requested" } as const;
  const manager = { id: "b", role: "manager" } as const;
  for (const decision of ["approved", "rejected"] as const) {
    expect(canTransition(pending, decision, 11, { ...owner, id: "a" })).toBe(false);
    expect(canTransition(pending, decision, 11, { ...manager, delegated: ["below_cost"] })).toBe(
      false,
    );
    expect(canTransition(pending, decision, 11, { ...manager, delegated: ["cancel"] })).toBe(true);
    expect(
      canTransition(pending, decision, 11, { id: "b", role: "counter", delegated: ["cancel"] }),
    ).toBe(false);
  }
  expect(permissionMode(seedPermissions("manager", 100), "bill.cancel")).toBe("request");
});

it("requires the requester for consumption", () => {
  const approved = { ...request, status: "approved" } as const;
  for (const id of ["b", "c"])
    expect(canTransition(approved, "consumed", 11, { ...owner, id })).toBe(false);
});
it("rejects invalid time and missing delegation", () => {
  const pending = { ...request, status: "requested" } as const;
  for (const now of [NaN, 10.5]) expect(canTransition(pending, "approved", now, owner)).toBe(false);
  expect(canTransition(pending, "approved", 11, { id: "b", role: "manager" })).toBe(false);
});
