import type { TintResolveInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { resolveOutcome } from "./resolveOutcome";

/** Spec 002 T064: any tint.resolve failure becomes the problem to show, NO_FORMULA marked apart. */
const INPUT: TintResolveInput = {
  productFamilyId: "royale",
  shadeId: "sky",
  packVariantId: "pastel-4l",
};

describe("resolveOutcome (spec 002 T064)", () => {
  it("keeps main's message for an error other than NO_FORMULA", async () => {
    installFakeShopos({
      "tint.resolve": () => {
        throw Object.assign(new Error("The tint charges could not be read."), { code: "INTERNAL" });
      },
    });

    expect(await resolveOutcome(INPUT)).toEqual({
      resolved: null,
      problem: { isNoFormula: false, message: "The tint charges could not be read." },
    });
  });

  it("keeps the message when the call itself fails, not as an answer from main", async () => {
    window.shopos = {
      "tint.resolve": () => Promise.reject(new Error("The app is closing")),
    } as unknown as typeof window.shopos;

    expect(await resolveOutcome(INPUT)).toEqual({
      resolved: null,
      problem: { isNoFormula: false, message: "The app is closing" },
    });
  });
});
