import { CoreError, normaliseIndianPhone, toWhatsAppPhone } from "../../src";

describe("phone (T008)", () => {
  it("normalises +91, spaces, hyphens, and leading zero to 10 digits", () => {
    expect(normaliseIndianPhone("+91 98765-43210")).toBe("9876543210");
    expect(normaliseIndianPhone("098765 43210")).toBe("9876543210");
    expect(normaliseIndianPhone("919876543210")).toBe("9876543210");
    expect(toWhatsAppPhone("+91 98765 43210")).toBe("919876543210");
  });

  it("rejects numbers that are not 10 digits with INVALID_PHONE", () => {
    let caught: unknown;
    try {
      normaliseIndianPhone("98765");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CoreError);
    expect((caught as CoreError).code).toBe("INVALID_PHONE");
  });
});
