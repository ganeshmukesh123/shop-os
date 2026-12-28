import { invalidFieldProps } from "./invalidFieldProps";

describe("invalidFieldProps (issue 269)", () => {
  it("marks an invalid field and points it at the message that says why", () => {
    expect(invalidFieldProps(true, "reason-error")).toEqual({
      "aria-invalid": true,
      "aria-describedby": "reason-error",
    });
  });

  it("adds nothing to a field that is fine or lacks a message id", () => {
    expect(invalidFieldProps(false, "reason-error")).toEqual({});
    expect(invalidFieldProps(true, "")).toEqual({});
  });

  it("preserves an existing help-text aria-describedby id alongside the error id", () => {
    expect(invalidFieldProps(true, "reason-error", "reason-help")).toEqual({
      "aria-invalid": true,
      "aria-describedby": "reason-help reason-error",
    });
    expect(invalidFieldProps(false, "reason-error", "reason-help")).toEqual({
      "aria-describedby": "reason-help",
    });
  });
});
