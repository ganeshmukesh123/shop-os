import { act, renderHook, waitFor } from "@testing-library/react";
import { buildAxisSignature } from "@shopos/core";
import {
  apexDetail,
  apexPack,
  tenLitreCombinations,
} from "../../../../../../../tests/helpers/editFamilyFixtures";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { refusalProblems } from "../../refusalProblems";
import { useEditFamily } from "./useEditFamily";

/** Spec 021 T047: the Edit family form's state, load and save. */
const APX1 = "apex-apx1-4l";
const TEN_LITRE_APX1 = buildAxisSignature({ base_type: "APX1", pack_size: "10 L" });

const sentInputs = (calls: { commandName: string; input: unknown }[], commandName: string) =>
  calls.filter((sent) => sent.commandName === commandName).map((sent) => sent.input);

/** A refusal as the main process sends it: a code, a message, and the row it is about. */
const refusal = (code: string, message: string, details?: object) =>
  Object.assign(new Error(message), { code, details });

async function openForm() {
  const onSaved = vi.fn();
  const fake = installFakeShopos({
    "families.get": () => apexDetail(),
    "families.previewVariants": () => ({ combinations: tenLitreCombinations(["APX1"]) }),
    "families.saveEdit": () => ({ family: apexDetail().family, variants: [] }),
  });
  const hook = renderHook(() => useEditFamily("family-apex", onSaved));
  await waitFor(() => expect(hook.result.current.form).not.toBeNull());
  return { ...hook, fake, onSaved };
}

describe("useEditFamily (spec 021 US4)", () => {
  it("reads the family afresh on open and reopen, and starts with nothing changed", async () => {
    const first = await openForm();
    expect(first.result.current.form?.name).toBe("Apex Exterior Emulsion");
    expect(first.result.current.isDirty).toBe(false);
    expect(first.result.current.summary.hasChanges).toBe(false);
    expect(sentInputs(first.fake.calls, "families.get")).toEqual([{ id: "family-apex" }]);
    first.unmount();

    const updated = apexDetail([
      apexPack("APX1", { sellingPricePaise: 150_000, stockMilli: 6_000 }),
    ]);
    const fake = installFakeShopos({ "families.get": () => updated });
    const second = renderHook(() => useEditFamily("family-apex", vi.fn()));
    await waitFor(() => expect(second.result.current.form?.items[0]?.priceText).toBe("1500.00"));
    expect(second.result.current.form?.items[0]?.stockMilli).toBe(6_000);
    expect(sentInputs(fake.calls, "families.get")).toEqual([{ id: "family-apex" }]);
  });

  it("saves only what changed, ignores re-entrant saves, and notifies onSaved once", async () => {
    let resolveSave!: (value: {
      family: ReturnType<typeof apexDetail>["family"];
      variants: ReturnType<typeof apexDetail>["variants"];
    }) => void;
    const onSaved = vi.fn();
    const fake = installFakeShopos({
      "families.get": () => apexDetail(),
      "families.saveEdit": () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    });
    const { result } = renderHook(() => useEditFamily("family-apex", onSaved));
    await waitFor(() => expect(result.current.form).not.toBeNull());

    act(() => {
      result.current.setItem(APX1, { priceText: "1450" });
      result.current.setCategoryId("cat-paints");
      result.current.setBrandId("brand-ap");
    });
    let firstPromise!: Promise<boolean>;
    let secondResult = true;
    await act(async () => {
      firstPromise = result.current.save();
      secondResult = await result.current.save();
    });
    expect(secondResult).toBe(false);
    expect(sentInputs(fake.calls, "families.saveEdit")).toHaveLength(1);

    let firstResult = false;
    await act(async () => {
      resolveSave({ family: apexDetail().family, variants: [] });
      firstResult = await firstPromise;
    });
    expect(firstResult).toBe(true);
    expect(sentInputs(fake.calls, "families.saveEdit")).toEqual([
      {
        familyId: "family-apex",
        family: { categoryId: "cat-paints", brandId: "brand-ap" },
        itemChanges: [{ variantId: APX1, pricePaise: 145_000 }],
        newItems: [],
      },
    ]);
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("sends nothing while a row is mistyped or before load finishes, and names the row", async () => {
    let resolveLoad!: (value: ReturnType<typeof apexDetail>) => void;
    const fake = installFakeShopos({
      "families.get": () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    });
    const { result } = renderHook(() => useEditFamily("family-apex", vi.fn()));
    act(() => result.current.setName("Ignored before load"));
    await act(async () => {
      expect(await result.current.save()).toBe(false);
      await result.current.showCombinations();
    });
    await act(async () => resolveLoad(apexDetail()));
    await waitFor(() => expect(result.current.form).not.toBeNull());

    act(() => result.current.setItem(APX1, { priceText: "abc" }));
    await act(async () => {
      expect(await result.current.save()).toBe(false);
    });
    expect(sentInputs(fake.calls, "families.saveEdit")).toEqual([]);
    expect(result.current.problems).toMatchObject([{ rowKey: APX1, field: "pricePaise" }]);
  });

  it("preserves edits typed while showCombinations is pending, flags none-new, and handles errors", async () => {
    let resolvePreview!: (value: { combinations: ReturnType<typeof tenLitreCombinations> }) => void;
    const fake = installFakeShopos({
      "families.get": () => apexDetail(),
      "families.previewVariants": () =>
        new Promise((resolve) => {
          resolvePreview = resolve;
        }),
    });
    const { result } = renderHook(() => useEditFamily("family-apex", vi.fn()));
    await waitFor(() => expect(result.current.form).not.toBeNull());

    act(() => result.current.setNewValues("pack_size", "10 L"));
    let previewPromise!: Promise<void>;
    act(() => {
      previewPromise = result.current.showCombinations();
    });
    act(() => result.current.setItem(APX1, { priceText: "1550" }));
    await act(async () => {
      resolvePreview({ combinations: tenLitreCombinations(["APX1"]) });
      await previewPromise;
    });
    expect(sentInputs(fake.calls, "families.previewVariants")).toEqual([
      {
        axisKeys: ["base_type", "pack_size"],
        axisValues: { base_type: ["APX1", "APX2"], pack_size: ["4 L", "10 L"] },
      },
    ]);
    expect(result.current.form?.items[0]?.priceText).toBe("1550");
    expect(result.current.form?.newRows.map((row) => row.axisSignature)).toEqual([TEN_LITRE_APX1]);
    expect(result.current.isNoneNew).toBe(false);

    installFakeShopos({
      "families.previewVariants": () => ({ combinations: [] }),
    });
    await act(async () => result.current.showCombinations());
    expect(result.current.isNoneNew).toBe(true);

    installFakeShopos({
      "families.previewVariants": () => {
        throw new Error("Preview offline");
      },
    });
    await act(async () => result.current.showCombinations());
    expect(result.current.errorText).toBe("Preview offline");
  });

  it("keeps baseline on refusal reload so concurrent price edits are never clobbered", async () => {
    const reloaded = apexDetail([
      apexPack("APX1", { stockMilli: 7_000 }),
      apexPack("APX2", { sellingPricePaise: 400_000 }),
    ]);
    const { result } = await openForm();
    const fake = installFakeShopos({
      "families.get": () => reloaded,
      "families.previewVariants": () => ({ combinations: tenLitreCombinations(["APX1"]) }),
      "families.saveEdit": () => {
        throw refusal("DUPLICATE_SIGNATURE", "The family already has these values", {
          rowKey: TEN_LITRE_APX1,
          field: "axes",
        });
      },
    });

    act(() => result.current.setNewValues("pack_size", "10 L"));
    await act(async () => result.current.showCombinations());
    act(() => result.current.setNewRow(TEN_LITRE_APX1, { priceText: "3400" }));
    await act(async () => {
      await result.current.save();
    });

    await waitFor(() => expect(result.current.form?.items[0]?.stockMilli).toBe(7_000));
    expect(result.current.summary.pricesChanged).toBe(0);
    expect(result.current.problems).toEqual([
      {
        rowKey: TEN_LITRE_APX1,
        field: "axes",
        code: "DUPLICATE_SIGNATURE",
        message: "The family already has an item with these values.",
      },
    ]);
    expect(result.current.form?.newRows[0]?.priceText).toBe("3400");
    expect(result.current.isDirty).toBe(true);

    // Retry save after fixing: untouched APX2 must not appear in itemChanges
    const retryFake = installFakeShopos({
      "families.saveEdit": () => ({ family: apexDetail().family, variants: [] }),
    });
    await act(async () => {
      expect(await result.current.save()).toBe(true);
    });
    expect(sentInputs(retryFake.calls, "families.saveEdit")[0]).toMatchObject({ itemChanges: [] });
    expect(fake.calls.some((sent) => sent.commandName === "families.get")).toBe(true);
  });

  it("handles form-level refusals, unknown row codes, INVALID_FIELD, load/reload errors, and familyId switches", async () => {
    // Initial load failure
    installFakeShopos({
      "families.get": () => {
        throw new Error("DB locked");
      },
    });
    const failed = renderHook(() => useEditFamily("family-apex", vi.fn()));
    await waitFor(() => expect(failed.result.current.errorText).toBe("DB locked"));
    failed.unmount();

    // Unmount mid-load ignores late resolution
    let resolveLate!: (value: ReturnType<typeof apexDetail>) => void;
    installFakeShopos({
      "families.get": () =>
        new Promise((resolve) => {
          resolveLate = resolve;
        }),
    });
    const unmounted = renderHook(() => useEditFamily("family-apex", vi.fn()));
    unmounted.unmount();
    await act(async () => resolveLate(apexDetail()));

    // Refusals: DUPLICATE_NAME, INVALID_FIELD (mapped), unknown row code, non-ApiError, and failed reload
    const { result, rerender } = renderHook(({ id }) => useEditFamily(id, vi.fn()), {
      initialProps: { id: "family-apex" },
    });
    installFakeShopos({ "families.get": () => apexDetail() });
    rerender({ id: "family-two" });
    await waitFor(() => expect(result.current.form).not.toBeNull());

    installFakeShopos({
      "families.get": () => {
        throw new Error("Reload failed");
      },
      "families.saveEdit": () => {
        throw refusal("DUPLICATE_NAME", "A family called Apex Ultima already exists", {});
      },
    });
    act(() => result.current.setName("Apex Ultima"));
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.problems).toEqual([]);
    expect(result.current.errorText).toBe("A family called Apex Ultima already exists");

    // Failed reloadError must not reappear after feedback clears
    installFakeShopos({ "families.previewVariants": () => ({ combinations: [] }) });
    await act(async () => result.current.showCombinations());
    expect(result.current.errorText).toBeNull();

    // INVALID_FIELD maps to shopkeeper copy (no raw Zod leak)
    installFakeShopos({
      "families.get": () => apexDetail(),
      "families.saveEdit": () => {
        throw refusal("INVALID_FIELD", "Raw zod error");
      },
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.errorText).toBe("Check the highlighted fields and try again.");

    // Unknown row refusal code falls back to error message; non-ApiError surfaces message
    installFakeShopos({
      "families.get": () => apexDetail(),
      "families.saveEdit": () => {
        throw refusal("CUSTOM_CODE", "Custom row failure", { rowKey: APX1, field: "hsnCode" });
      },
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.problems).toMatchObject([
      { rowKey: APX1, field: "hsnCode", code: "CUSTOM_CODE", message: "Custom row failure" },
    ]);

    installFakeShopos({
      "families.get": () => apexDetail(),
      "families.saveEdit": () => {
        throw new Error("Transport down");
      },
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.errorText).toBe("Transport down");
    expect(refusalProblems(new Error("Offline"))).toEqual({ problems: [], errorText: "Offline" });
  });
});
