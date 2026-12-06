import { z } from "zod";

/**
 * families.saveEdit's input (spec 021 data-model FamilyEditInput). Every part is a strict object,
 * so a kind or a unit, which Edit family never changes (research D5), is refused, not ignored.
 * Rules that need the database (names, combinations, merged items) are the service's.
 */
const id = z.string().min(1);
const paise = z.number().int().safe().min(0);
const hsnCode = z
  .string()
  .regex(/^(\d{4}|\d{6}|\d{8})$/, "HSN must be 4, 6 or 8 digits")
  .nullish();

const familyDetails = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    categoryId: id.nullish(),
    brandId: id.nullish(),
    spec: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const itemChange = z
  .object({
    variantId: id,
    pricePaise: paise.optional(),
    hsnCode,
    isActive: z.boolean().optional(),
  })
  .strict();

const newItem = z
  .object({
    axes: z.record(z.string(), z.string()),
    pricePaise: paise,
    openingQtyMilli: z.number().int().safe().min(0).optional(),
    hsnCode,
  })
  .strict();

export const familiesSaveEditInput = z
  .object({
    familyId: id,
    family: familyDetails.default({}),
    itemChanges: z.array(itemChange).default([]),
    /** Values added to an attribute; an existing value is never removed or renamed */
    newValues: z.record(z.string(), z.array(z.string().trim().min(1))).default({}),
    newItems: z.array(newItem).default([]),
  })
  .strict();
/** What a caller sends: every part but familyId may be left out. */
export type FamiliesSaveEditInput = z.input<typeof familiesSaveEditInput>;
/** The same after parsing, each part filled ({} or []). */
export type ParsedFamiliesSaveEditInput = z.output<typeof familiesSaveEditInput>;
