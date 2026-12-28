import { z } from "zod";

/**
 * families.saveEdit's input (spec 021 data-model FamilyEditInput). Every part is a strict object,
 * so a kind or a unit, which Edit family never changes (research D5), is refused, not ignored.
 * Rules that need the database (names, combinations, merged items) are the service's.
 */
/** 4, 6 or 8 digits (spec 002 T089). */
export const HSN_MAX_LENGTH = 8;
export const HSN_PATTERN = /^(\d{4}|\d{6}|\d{8})$/;
/** Maximum length of a family name across forms and IPC validation. */
export const FAMILY_NAME_MAX_LENGTH = 120;

const id = z.string().min(1);
const paise = z.number().int().safe().min(0);
const hsnCode = z.string().regex(HSN_PATTERN, "HSN must be 4, 6 or 8 digits").nullish();

const familyDetails = z
  .object({
    name: z.string().trim().min(1).max(FAMILY_NAME_MAX_LENGTH).optional(),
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
    axes: z.record(z.string(), z.string().trim().min(1)),
    pricePaise: paise,
    openingQtyMilli: z.number().int().safe().min(0).optional(),
    hsnCode,
    declaredQtyMilli: z.number().int().safe().positive().optional(),
    declaredUom: z.string().trim().min(1).optional(),
  })
  .strict();

const uniqueItemChanges = z
  .array(itemChange)
  .refine(
    (changes) => new Set(changes.map((change) => change.variantId)).size === changes.length,
    "Each item can be listed once",
  );

export const familiesSaveEditInput = z
  .object({
    familyId: id,
    family: familyDetails.default({}),
    itemChanges: uniqueItemChanges.default([]),
    newItems: z.array(newItem).default([]),
  })
  .strict();
/** What a caller sends: every part but familyId may be left out. */
export type FamiliesSaveEditInput = z.input<typeof familiesSaveEditInput>;
/** The same after parsing, each part filled ({} or []). */
export type ParsedFamiliesSaveEditInput = z.output<typeof familiesSaveEditInput>;
