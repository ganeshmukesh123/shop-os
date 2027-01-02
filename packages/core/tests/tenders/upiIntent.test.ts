import { buildBillUpiIntent, formatUpiAmountPaise } from "../../src/tenders/upiIntent";

describe("buildBillUpiIntent (003 T009)", () => {
  it("builds exact NPCI upi://pay intent URL with URL-encoded values and integer formatting", () => {
    const url = buildBillUpiIntent({
      vpa: "shop@bank",
      payeeName: "Shop Name",
      amountPaise: 100_000,
      billNo: "C1/26-27/000123",
    });
    expect(url).toBe(
      "upi://pay?pa=shop%40bank&pn=Shop%20Name&am=1000.00&cu=INR&tn=C1%2F26-27%2F000123",
    );
    expect(formatUpiAmountPaise(5)).toBe("0.05");
  });

  it("formats integers across 0 to 10,00,00,000 paise without floating point drift", () => {
    const samples = [0, 1, 5, 9, 10, 99, 100, 105, 1999, 123_456, 99_999_999, 100_000_000];
    for (const paise of samples) {
      const formatted = formatUpiAmountPaise(paise);
      expect(formatted).toMatch(/^\d+\.\d{2}$/);
      const [rupeesText, paiseText] = formatted.split(".");
      expect(Number(rupeesText) * 100 + Number(paiseText)).toBe(paise);
    }
    for (let step = 0; step <= 100_000_000; step += 99_731) {
      const formatted = formatUpiAmountPaise(step);
      const [rupeesText, paiseText] = formatted.split(".");
      expect(Number(rupeesText) * 100 + Number(paiseText)).toBe(step);
    }
  });
});
