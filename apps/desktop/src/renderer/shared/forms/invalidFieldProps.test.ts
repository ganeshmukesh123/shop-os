import { invalidFieldProps } from "./invalidFieldProps";

describe("invalidFieldProps (issue 269)", () => {
  it("marks an invalid field and points it at the message that says why", () => {
    expect(invalidFieldProps(true, "reason-error")).toEqual({
      "aria-invalid": true,
      "aria-describedby": "reason-error",
    });
  });

  it("adds nothing to a field that is fine", () => {
    expect(invalidFieldProps(false, "reason-error")).toEqual({});
  });
});
