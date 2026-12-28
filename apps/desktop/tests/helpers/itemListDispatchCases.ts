import type { IItemListCommandMap } from "@shopos/core";

/** Spec 021's commands for ipcRegistration.test.ts, on an empty shop. */
export const ITEM_LIST_DISPATCH_CASES = {
  "items.counts": {
    input: {},
    expected: {
      ok: true,
      data: { allActive: 0, needsCorrection: 0, families: 0, inactive: 0 },
    },
  },
  "items.listRows": {
    input: { tile: "allActive", view: "flat", limit: 10, offset: 0 },
    expected: { ok: true, data: { rows: [], total: 0, itemTotal: 0 } },
  },
} satisfies Record<keyof IItemListCommandMap, { input: unknown; expected: object }>;
