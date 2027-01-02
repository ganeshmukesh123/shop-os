import { assertPaise, parseRupees, type Paise } from "../money";
import { editDistanceWithin } from "../search/editDistance";
import { normaliseSearchText } from "../search/normaliseSearchText";
import { trigramSimilarity } from "../search/likelyDuplicates";
import { inspectGstin } from "./gstin";
import type { PartyType } from "./partyCommands";
import { normaliseIndianPhone } from "./phone";

export interface IPartyImportError {
  row: number;
  column: string;
  message: string;
}

export interface IPartyDuplicateMember {
  row: number;
  name: string;
  phone: string | null;
}

export interface IPartyDuplicateGroup {
  reason: "same_phone" | "similar_name";
  key: string;
  rows: IPartyDuplicateMember[];
}

export interface IParsedPartyImportRow {
  rowNumber: number;
  name: string;
  type: PartyType;
  phones: Array<{ phone: string; isPrimary: boolean }>;
  address: string | null;
  area: string | null;
  pinCode: string | null;
  gstin: string | null;
  tierCode: string;
  creditLimitPaise: Paise | null;
  creditDays: number | null;
  openingBalancePaise: Paise;
  asOfDate: string;
}

export interface IReadPartyImportResult {
  rows: IParsedPartyImportRow[];
  errors: IPartyImportError[];
  duplicateGroups: IPartyDuplicateGroup[];
  openingTotalPaise: Paise;
}

const VALID_PARTY_TYPES = new Set<string>([
  "customer",
  "contractor",
  "dealer",
  "distributor",
  "staff",
]);
const PIN_RE = /^\d{6}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type ColumnKey =
  | "name"
  | "type"
  | "phones"
  | "address"
  | "area"
  | "pin"
  | "gstin"
  | "tier"
  | "limit"
  | "days"
  | "openingBalance"
  | "asOfDate";

const HEADER_ALIASES: Record<string, ColumnKey> = {
  name: "name",
  partyname: "name",
  party: "name",
  type: "type",
  partytype: "type",
  phone: "phones",
  phones: "phones",
  mobile: "phones",
  address: "address",
  area: "area",
  locality: "area",
  pin: "pin",
  pincode: "pin",
  gstin: "gstin",
  gst: "gstin",
  tier: "tier",
  pricetier: "tier",
  limit: "limit",
  creditlimit: "limit",
  days: "days",
  creditdays: "days",
  openingbalance: "openingBalance",
  opening: "openingBalance",
  balance: "openingBalance",
  asofdate: "asOfDate",
  asof: "asOfDate",
  date: "asOfDate",
};

function normaliseHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseSignedRupees(raw: string): Paise | null {
  const cleaned = raw.trim().replace(/^₹\s*/, "");
  if (!cleaned) return 0;
  const isNegative = cleaned.startsWith("-");
  const unsigned = isNegative ? cleaned.slice(1).trim() : cleaned.replace(/^\+/, "").trim();
  const magnitude = parseRupees(unsigned);
  if (magnitude === null) return null;
  return assertPaise(isNegative ? -magnitude : magnitude);
}

function buildColumnMap(headerRow: readonly string[]): Map<ColumnKey, number> {
  const map = new Map<ColumnKey, number>();
  headerRow.forEach((cell, index) => {
    const key = HEADER_ALIASES[normaliseHeader(cell ?? "")];
    if (key && !map.has(key)) map.set(key, index);
  });
  return map;
}

function cellOf(row: readonly string[], map: Map<ColumnKey, number>, key: ColumnKey): string {
  const index = map.get(key);
  return index === undefined ? "" : (row[index] ?? "").trim();
}

function findDuplicateGroups(rows: readonly IParsedPartyImportRow[]): IPartyDuplicateGroup[] {
  const groups: IPartyDuplicateGroup[] = [];

  // 1. Group by shared normalized phone number.
  const byPhone = new Map<string, IPartyDuplicateMember[]>();
  for (const row of rows) {
    for (const phoneItem of row.phones) {
      const list = byPhone.get(phoneItem.phone) ?? [];
      list.push({ row: row.rowNumber, name: row.name, phone: phoneItem.phone });
      byPhone.set(phoneItem.phone, list);
    }
  }
  for (const [phone, members] of byPhone.entries()) {
    if (members.length > 1) {
      groups.push({ reason: "same_phone", key: phone, rows: members });
    }
  }

  // 2. Group near-identical party names (edit distance <= 2 or trigram >= 0.6).
  const visited = new Set<number>();
  for (let firstIdx = 0; firstIdx < rows.length; firstIdx += 1) {
    if (!visited.has(firstIdx)) {
      const anchor = rows[firstIdx]!;
      const anchorNorm = normaliseSearchText(anchor.name);
      const cluster: IPartyDuplicateMember[] = [
        { row: anchor.rowNumber, name: anchor.name, phone: anchor.phones[0]?.phone ?? null },
      ];
      for (let secondIdx = firstIdx + 1; secondIdx < rows.length; secondIdx += 1) {
        if (!visited.has(secondIdx)) {
          const candidate = rows[secondIdx]!;
          const candidateNorm = normaliseSearchText(candidate.name);
          const similar =
            (anchorNorm.length >= 4 &&
              candidateNorm.length >= 4 &&
              editDistanceWithin(anchorNorm, candidateNorm, 2) !== null) ||
            trigramSimilarity(anchor.name, candidate.name) >= 0.6;
          if (similar) {
            visited.add(secondIdx);
            cluster.push({
              row: candidate.rowNumber,
              name: candidate.name,
              phone: candidate.phones[0]?.phone ?? null,
            });
          }
        }
      }
      if (cluster.length > 1) {
        visited.add(firstIdx);
        groups.push({ reason: "similar_name", key: anchor.name, rows: cluster });
      }
    }
  }

  return groups;
}

export function readPartyImportRows(
  sheetRows: readonly (readonly string[])[],
  options: { defaultAsOfDate: string },
): IReadPartyImportResult {
  if (sheetRows.length === 0) {
    return {
      rows: [],
      errors: [{ row: 1, column: "name", message: "File is empty." }],
      duplicateGroups: [],
      openingTotalPaise: 0,
    };
  }

  const colMap = buildColumnMap(sheetRows[0] ?? []);
  const errors: IPartyImportError[] = [];
  if (!colMap.has("name")) {
    errors.push({ row: 1, column: "name", message: "Missing required 'name' column." });
    return { rows: [], errors, duplicateGroups: [], openingTotalPaise: 0 };
  }

  const goodRows: IParsedPartyImportRow[] = [];
  let openingTotalPaise = 0;

  for (let rowIndex = 1; rowIndex < sheetRows.length; rowIndex += 1) {
    const rawRow = sheetRows[rowIndex] ?? [];
    const isBlank = rawRow.every((cell) => !cell || !cell.trim());
    if (!isBlank) {
      const rowNumber = rowIndex + 1;
      const rowErrors: IPartyImportError[] = [];

      const name = cellOf(rawRow, colMap, "name");
      if (!name || name.length > 120) {
        rowErrors.push({
          row: rowNumber,
          column: "name",
          message: "Party name is required (max 120 chars).",
        });
      }

      const rawType = cellOf(rawRow, colMap, "type").toLowerCase() || "customer";
      if (!VALID_PARTY_TYPES.has(rawType)) {
        rowErrors.push({
          row: rowNumber,
          column: "type",
          message: `Invalid party type '${rawType}'.`,
        });
      }

      const rawPhones = cellOf(rawRow, colMap, "phones");
      const phones: Array<{ phone: string; isPrimary: boolean }> = [];
      if (rawPhones) {
        const parts = rawPhones
          .split(/[,;/]+/)
          .map((part) => part.trim())
          .filter(Boolean);
        for (const part of parts) {
          try {
            const norm = normaliseIndianPhone(part);
            if (!phones.some((item) => item.phone === norm)) {
              phones.push({ phone: norm, isPrimary: phones.length === 0 });
            }
          } catch {
            rowErrors.push({
              row: rowNumber,
              column: "phones",
              message: `Invalid 10-digit Indian phone '${part}'.`,
            });
          }
        }
      }

      const address = cellOf(rawRow, colMap, "address") || null;
      const area = cellOf(rawRow, colMap, "area") || null;
      const pinCode = cellOf(rawRow, colMap, "pin") || null;
      if (pinCode && !PIN_RE.test(pinCode)) {
        rowErrors.push({ row: rowNumber, column: "pin", message: "PIN code must be 6 digits." });
      }

      const gstinRaw = cellOf(rawRow, colMap, "gstin").toUpperCase();
      const gstin = gstinRaw || null;
      if (gstin && !inspectGstin(gstin).formatValid) {
        rowErrors.push({
          row: rowNumber,
          column: "gstin",
          message: `Invalid GSTIN format '${gstin}'.`,
        });
      }

      const tierCode = cellOf(rawRow, colMap, "tier").toLowerCase() || "retail";

      const rawLimit = cellOf(rawRow, colMap, "limit");
      let creditLimitPaise: Paise | null = null;
      if (rawLimit) {
        const parsedLimit = parseRupees(rawLimit.replace(/^₹\s*/, ""));
        if (parsedLimit === null || parsedLimit < 0) {
          rowErrors.push({
            row: rowNumber,
            column: "limit",
            message: `Invalid credit limit '${rawLimit}'.`,
          });
        } else {
          creditLimitPaise = parsedLimit;
        }
      }

      const rawDays = cellOf(rawRow, colMap, "days");
      let creditDays: number | null = null;
      if (rawDays) {
        const parsedDays = Number(rawDays);
        if (!Number.isInteger(parsedDays) || parsedDays < 0 || parsedDays > 365) {
          rowErrors.push({
            row: rowNumber,
            column: "days",
            message: `Credit days must be an integer 0–365 (got '${rawDays}').`,
          });
        } else {
          creditDays = parsedDays;
        }
      }

      const rawOpening = cellOf(rawRow, colMap, "openingBalance");
      const openingBalancePaise = parseSignedRupees(rawOpening);
      if (openingBalancePaise === null) {
        rowErrors.push({
          row: rowNumber,
          column: "opening_balance",
          message: `Invalid opening balance '${rawOpening}'.`,
        });
      }

      const rawAsOf = cellOf(rawRow, colMap, "asOfDate");
      const asOfDate = rawAsOf || options.defaultAsOfDate;
      if (!ISO_DATE_RE.test(asOfDate)) {
        rowErrors.push({
          row: rowNumber,
          column: "as_of_date",
          message: `Invalid as-of date '${rawAsOf}' (expected YYYY-MM-DD).`,
        });
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
      } else {
        const validOpening = openingBalancePaise ?? 0;
        openingTotalPaise = assertPaise(openingTotalPaise + validOpening);
        goodRows.push({
          rowNumber,
          name,
          type: rawType as PartyType,
          phones,
          address,
          area,
          pinCode,
          gstin,
          tierCode,
          creditLimitPaise,
          creditDays,
          openingBalancePaise: validOpening,
          asOfDate,
        });
      }
    }
  }

  return {
    rows: goodRows,
    errors,
    duplicateGroups: findDuplicateGroups(goodRows),
    openingTotalPaise,
  };
}
