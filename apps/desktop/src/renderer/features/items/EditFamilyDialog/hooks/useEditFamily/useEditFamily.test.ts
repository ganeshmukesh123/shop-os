import { act, renderHook, waitFor } from "@testing-library/react";
import {
  apexDetail,
  apexPack,
  tenLitreCombinations,
} from "../../../../../../../tests/helpers/editFamilyFixtures";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { useEditFamily } from "./useEditFamily";

/** Spec 021 T047: the Edit family form's state, load and save. */
const APX1 = "apex-apx1-4l";
const TEN_LITRE_APX1 = "base_type=APX1|pack_size=10 L";

const sentInputs = (calls: { commandName: string; input: unknown }[], commandName: string) =>
  calls.filter((sent) => sent.commandName === commandName).map((sent) => sent.input);

/** A refusal as the main process sends it: a code, a message, and the row it is about. */
const refusal = (code: string, message: string, details: object) =>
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
  it("reads the family afresh and starts with nothing changed", async () => {
    const { result, fake } = await openForm();

    expect(result.current.form?.name).toBe("Apex Exterior Emulsion");
    expect(result.current.isDirty).toBe(false);
    expect(result.current.summary.hasChanges).toBe(false);
    expect(sentInputs(fake.calls, "families.get")).toEqual([{ id: "family-apex" }]);
  });

  it("saves only what changed, then tells the screen", async () => {
    const { result, fake, onSaved } = await openForm();

    act(() => result.current.setItem(APX1, { priceText: "1450" }));
    let isSaved = false;
    await act(async () => {
      isSaved = await result.current.save();
    });

    expect(isSaved).toBe(true);
    expect(sentInputs(fake.calls, "families.saveEdit")).toEqual([
      {
        familyId: "family-apex",
        family: {},
        itemChanges: [{ variantId: APX1, pricePaise: 145_000 }],
        newValues: {},
        newItems: [],
      },
    ]);
    expect(onSaved).toHaveBeenCalled();
  });

  it("sends nothing while a row is mistyped, and names that row", async () => {
    const { result, fake } = await openForm();

    act(() => result.current.setItem(APX1, { priceText: "abc" }));
    await act(async () => {
      await result.current.save();
    });

    expect(sentInputs(fake.calls, "families.saveEdit")).toEqual([]);
    expect(result.current.problems).toMatchObject([{ rowKey: APX1, field: "pricePaise" }]);
  });

  it("lists the new combinations of the typed values", async () => {
    const { result, fake } = await openForm();

    act(() => result.current.setNewValues("pack_size", "10 L"));
    await act(async () => {
      await result.current.showCombinations();
    });

    expect(sentInputs(fake.calls, "families.previewVariants")).toEqual([
      {
        axisKeys: ["base_type", "pack_size"],
        axisValues: { base_type: ["APX1", "APX2"], pack_size: ["4 L", "10 L"] },
      },
    ]);
    expect(result.current.form?.newRows.map((row) => row.axisSignature)).toEqual([TEN_LITRE_APX1]);
    expect(result.current.isNoneNew).toBe(false);
  });

  it("keeps the form on a refusal, marks the row and reads the stock again", async () => {
    const reloaded = apexDetail([apexPack("APX1", { stockMilli: 7_000 }), apexPack("APX2")]);
    const { result } = await openForm();
    installFakeShopos({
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
    await act(async () => {
      await result.current.showCombinations();
    });
    act(() => result.current.setNewRow(TEN_LITRE_APX1, { priceText: "3400" }));
    await act(async () => {
      await result.current.save();
    });

    await waitFor(() => expect(result.current.form?.items[0]?.stockMilli).toBe(7_000));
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
  });

  it("shows a refusal about no row, such as a name in use, as the form's message", async () => {
    const { result } = await openForm();
    installFakeShopos({
      "families.get": () => apexDetail(),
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
  });
});
