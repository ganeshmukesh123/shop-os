/** The declared units a tint charge can be for; the codes match the declared-unit list (FR-009). */
export const CHARGE_UNITS = ["litre", "ml", "kg"] as const;
/** A new row starts in litres, the unit of most paint cans (4 L, 10 L, 20 L). */
export const DEFAULT_CHARGE_UNIT = "litre";
/** The message the size and charge boxes point at when a row is incomplete. */
export const CHARGES_ERROR_ID = "tint-charges-error";
