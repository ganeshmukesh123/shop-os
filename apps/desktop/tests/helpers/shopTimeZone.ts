/** settings.get as a shop in New York answers it: 10:00 in Kolkata on 29 Nov is still the 28th there. */
export const NEW_YORK_SETTINGS = {
  "settings.get": () => ({ timeZone: "America/New_York" }) as never,
};

/** 29 Nov 2026, 10:00 in Kolkata: 28 Nov, 23:30 in New York. */
export const MORNING_IN_KOLKATA_MS = new Date("2026-11-29T10:00:00+05:30").getTime();
