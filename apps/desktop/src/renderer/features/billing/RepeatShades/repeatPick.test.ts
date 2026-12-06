import type { ITintRepeat } from "@shopos/core";
import { entryText } from "./repeatPick";

const REPEAT = {
  shade: { shadeName: "Sky $& Blue" },
  baseVariant: { displayName: "Royale {mix} 4 L" },
  lines: [{ name: "Blue", qtyMilli: 12_500 }],
} as ITintRepeat;

describe("repeatPick.entryText with names that look like patterns (issue 269)", () => {
  it("keeps the shade and can names as typed and puts the mix only in its own place", () => {
    expect(entryText(REPEAT)).toBe("Sky $& Blue, Royale {mix} 4 L: Blue 12.5 ml");
  });
});
