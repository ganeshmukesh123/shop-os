import {
  ageOpenItems,
  assertPaise,
  businessDateOf,
  CoreError,
  daysBetweenBusinessDates,
  inspectGstin,
  normaliseIndianPhone,
  type ConsentPurpose,
  type ConsentSource,
  type IParty,
  type IPartyConsentRecord,
  type IPartyConsentState,
  type IPartyCreateInput,
  type IPartyPhoneInput,
  type IPartyPriceRow,
  type IPartySearchRow,
  type IPartyUpdateInput,
  type IPartyWarning,
  type Paise,
  type PartyType,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import { newId, nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import { PartyRepository } from "../../repositories/PartyRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import type { IAuditPort } from "../audit/AuditService";
import { LedgerService } from "../ledger/LedgerService";

export interface IPartyActor {
  userId: string;
  audit?: IAuditPort;
}

function normalizePhones(
  phones: readonly IPartyPhoneInput[],
): Array<{ phone: string; isPrimary: boolean }> {
  const seen = new Set<string>();
  const normalized = phones.map((entry) => {
    const phone = normaliseIndianPhone(entry.phone);
    if (seen.has(phone)) {
      throw new CoreError("INVALID_FIELD", `Duplicate phone number ${phone} on the same party.`);
    }
    seen.add(phone);
    return { phone, isPrimary: entry.isPrimary };
  });
  const primaryCount = normalized.filter((entry) => entry.isPrimary).length;
  if (primaryCount > 1) {
    throw new CoreError("INVALID_FIELD", "Only one phone number can be marked primary.");
  }
  if (normalized.length > 0 && primaryCount === 0) {
    normalized[0]!.isPrimary = true;
  }
  return normalized;
}

function validateAndCleanGstin(rawGstin: string | null | undefined): {
  gstin: string | null;
  warning: IPartyWarning | null;
} {
  const trimmed = rawGstin?.trim() ?? "";
  if (!trimmed) return { gstin: null, warning: null };
  const check = inspectGstin(trimmed);
  if (check.normalized.length !== 15) {
    throw new CoreError("INVALID_FIELD", "GSTIN must be 15 characters.");
  }
  if (!check.formatValid || !check.checksumValid) {
    return {
      gstin: check.normalized,
      warning: {
        code: "GSTIN_CHECK_FAILED",
        message: "GSTIN format or check character did not verify; please double-check.",
      },
    };
  }
  return { gstin: check.normalized, warning: null };
}

function validateOptionalPinCode(rawPin: string | null | undefined): string | null {
  const trimmed = rawPin?.trim() ?? "";
  if (!trimmed) return null;
  if (!/^\d{6}$/.test(trimmed)) {
    throw new CoreError("INVALID_FIELD", "PIN code must be 6 digits.");
  }
  return trimmed;
}

function buildConsentState(records: readonly IPartyConsentRecord[]): IPartyConsentState {
  let transactional: boolean | null = null;
  let marketing: boolean | null = null;
  for (const record of records) {
    if (record.purpose === "transactional") transactional = record.granted;
    if (record.purpose === "marketing") marketing = record.granted;
  }
  return { transactional, marketing, records: [...records] };
}

export class PartyService {
  readonly repo: PartyRepository;
  readonly ledger: LedgerService;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    ledger?: LedgerService,
  ) {
    this.repo = new PartyRepository(db, ctx);
    this.ledger = ledger ?? new LedgerService(db, ctx);
  }

  private todayBusinessDate(): string {
    const profile = new SettingsRepository(this.db, this.ctx).get();
    return businessDateOf(nowMs(), profile.timeZone);
  }

  private collectPhoneWarnings(
    phones: ReadonlyArray<{ phone: string }>,
    excludePartyId?: string,
  ): IPartyWarning[] {
    const matches = this.repo.findOtherPartiesByPhones(
      phones.map((entry) => entry.phone),
      excludePartyId,
    );
    if (matches.length === 0) return [];
    const names = [...new Set(matches.map((match) => match.partyName))];
    const partyIds = [...new Set(matches.map((match) => match.partyId))];
    return [
      {
        code: "SAME_PHONE_AS",
        message: `Same phone as ${names.join(", ")}`,
        partyIds,
      },
    ];
  }

  create(
    input: IPartyCreateInput,
    actor?: IPartyActor,
  ): { party: IParty; warnings: IPartyWarning[] } {
    const name = input.name.trim();
    if (!name || name.length > 80) {
      throw new CoreError("INVALID_FIELD", "Party name must be 1 to 80 characters.");
    }
    const phones = normalizePhones(input.phones);
    const pinCode = validateOptionalPinCode(input.pinCode);
    const gstinResult = validateAndCleanGstin(input.gstin);
    if (input.creditLimitPaise !== undefined && input.creditLimitPaise !== null) {
      assertPaise(input.creditLimitPaise, "credit limit");
      if (input.creditLimitPaise < 0) {
        throw new CoreError("INVALID_FIELD", "Credit limit cannot be negative.");
      }
    }
    if (
      input.creditDays !== undefined &&
      input.creditDays !== null &&
      (!Number.isInteger(input.creditDays) || input.creditDays < 0 || input.creditDays > 365)
    ) {
      throw new CoreError("INVALID_FIELD", "Credit days must be between 0 and 365.");
    }

    const warnings: IPartyWarning[] = [
      ...this.collectPhoneWarnings(phones),
      ...(gstinResult.warning ? [gstinResult.warning] : []),
    ];

    const createdParty = this.db.transaction((tx) => {
      const atMs = nowMs();
      const id = newId();
      const priceTierId = this.repo.resolvePriceTierId(input.tierCode, tx);
      this.repo.insertParty(tx, {
        id,
        type: input.type,
        name,
        address: input.address?.trim() || null,
        area: input.area?.trim() || null,
        pinCode,
        gstin: gstinResult.gstin,
        priceTierId,
        creditLimitPaise: input.creditLimitPaise ?? null,
        creditDays: input.creditDays ?? null,
        referredByPartyId: input.referredByPartyId ?? null,
        notes: input.notes?.trim() || null,
        nowMs: atMs,
      });
      this.repo.replacePhones(tx, id, phones, atMs);

      if (input.consent?.transactional !== undefined) {
        this.repo.insertConsent(tx, {
          partyId: id,
          purpose: "transactional",
          granted: input.consent.transactional,
          source: "party_page",
          userId: actor?.userId ?? null,
          recordedAt: atMs,
        });
      }
      if (input.consent?.marketing !== undefined) {
        this.repo.insertConsent(tx, {
          partyId: id,
          purpose: "marketing",
          granted: input.consent.marketing,
          source: "party_page",
          userId: actor?.userId ?? null,
          recordedAt: atMs,
        });
      }

      const loaded = this.repo.getById(id, tx)!;
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "party.create",
          userId: actor.userId,
          entityType: "party",
          entityId: id,
          afterJson: JSON.stringify({ name: loaded.name, type: loaded.type }),
        });
      }
      return loaded;
    });

    return { party: createdParty, warnings };
  }

  update(
    input: IPartyUpdateInput,
    actor?: IPartyActor,
  ): { party: IParty; warnings: IPartyWarning[] } {
    const existing = this.repo.getById(input.id);
    if (!existing) throw new CoreError("NOT_FOUND", "Party not found.");

    const warnings: IPartyWarning[] = [];
    const phones = input.phones ? normalizePhones(input.phones) : null;
    if (phones) warnings.push(...this.collectPhoneWarnings(phones, input.id));

    let gstinValue: string | null | undefined;
    if (input.gstin !== undefined) {
      const gstinResult = validateAndCleanGstin(input.gstin);
      gstinValue = gstinResult.gstin;
      if (gstinResult.warning) warnings.push(gstinResult.warning);
    }

    const pinCode =
      input.pinCode !== undefined ? validateOptionalPinCode(input.pinCode) : undefined;
    if (input.referredByPartyId === input.id) {
      throw new CoreError("INVALID_FIELD", "A party cannot refer itself.");
    }

    const updated = this.db.transaction((tx) => {
      const atMs = nowMs();
      const priceTierId =
        input.tierCode !== undefined ? this.repo.resolvePriceTierId(input.tierCode, tx) : undefined;
      this.repo.updateParty(tx, input.id, {
        type: input.type,
        name: input.name !== undefined ? input.name.trim() : undefined,
        address: input.address !== undefined ? input.address?.trim() || null : undefined,
        area: input.area !== undefined ? input.area?.trim() || null : undefined,
        pinCode,
        gstin: gstinValue,
        priceTierId,
        creditLimitPaise: input.creditLimitPaise,
        creditDays: input.creditDays,
        referredByPartyId: input.referredByPartyId,
        notes: input.notes !== undefined ? input.notes?.trim() || null : undefined,
        updatedAt: atMs,
      });
      if (phones) this.repo.replacePhones(tx, input.id, phones, atMs);

      const loaded = this.repo.getById(input.id, tx)!;
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "party.update",
          userId: actor.userId,
          entityType: "party",
          entityId: input.id,
          beforeJson: JSON.stringify({
            name: existing.name,
            creditLimitPaise: existing.creditLimitPaise,
            creditDays: existing.creditDays,
          }),
          afterJson: JSON.stringify({
            name: loaded.name,
            creditLimitPaise: loaded.creditLimitPaise,
            creditDays: loaded.creditDays,
          }),
        });
      }
      return loaded;
    });

    return { party: updated, warnings };
  }

  setActive(id: string, isActive: boolean, actor?: IPartyActor): { party: IParty } {
    const existing = this.repo.getById(id);
    if (!existing) throw new CoreError("NOT_FOUND", "Party not found.");

    const updated = this.db.transaction((tx) => {
      this.repo.setActive(tx, id, isActive, nowMs());
      const loaded = this.repo.getById(id, tx)!;
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "party.set_active",
          userId: actor.userId,
          entityType: "party",
          entityId: id,
          beforeJson: JSON.stringify({ isActive: existing.isActive }),
          afterJson: JSON.stringify({ isActive }),
        });
      }
      return loaded;
    });

    return { party: updated };
  }

  search(input: { query?: string; type?: PartyType; includeInactive?: boolean; limit?: number }): {
    parties: IPartySearchRow[];
  } {
    const today = this.todayBusinessDate();
    const rows = this.repo.searchParties({
      query: input.query,
      type: input.type,
      includeInactive: input.includeInactive,
      limit: input.limit ?? 50,
    });

    const parties: IPartySearchRow[] = rows.map((row) => {
      let isOverdue = false;
      if (row.creditDays !== null && row.balancePaise > 0) {
        const openDebts = this.ledger.listOpenDebtsInTx(this.db, row.id);
        isOverdue = openDebts.some(
          (debt) => daysBetweenBusinessDates(debt.entry.businessDate, today) > row.creditDays!,
        );
      }
      return { ...row, isOverdue };
    });

    return { parties };
  }

  get(id: string) {
    const loaded = this.repo.getById(id);
    if (!loaded) throw new CoreError("NOT_FOUND", "Party not found.");
    const phones = this.repo.listPhones(id);
    const balancePaise = this.ledger.repo.getStoredBalance(id);
    const consent = buildConsentState(this.repo.listConsents(id));
    const prices = this.repo.listPrices(id);
    const openDebts = this.ledger.listOpenDebtsInTx(this.db, id);
    const billIds = openDebts
      .filter((item) => item.entry.docType === "bill" && item.entry.docId)
      .map((item) => item.entry.docId!);
    const billNos = this.ledger.repo.getBillNumbers(billIds);
    const ageingResult = ageOpenItems(
      openDebts.map((item) => ({
        id: item.entry.id,
        businessDate: item.entry.businessDate,
        openPaise: item.openPaise,
        billNo: item.entry.docId ? billNos.get(item.entry.docId) : undefined,
      })),
      this.todayBusinessDate(),
    );

    return {
      party: loaded,
      phones,
      balancePaise,
      consent,
      ageing: {
        buckets: ageingResult.buckets,
        totalOpenPaise: ageingResult.totalOpenPaise,
        bills: ageingResult.items,
      },
      prices,
    };
  }

  setPrices(
    partyId: string,
    prices: ReadonlyArray<{ itemId: string; pricePaise: Paise }>,
    actor?: IPartyActor,
  ): { prices: IPartyPriceRow[] } {
    const existing = this.repo.getById(partyId);
    if (!existing) throw new CoreError("NOT_FOUND", "Party not found.");
    for (const row of prices) {
      assertPaise(row.pricePaise, "party price");
      if (row.pricePaise < 0) throw new CoreError("INVALID_AMOUNT", "Price cannot be negative.");
    }

    const saved = this.db.transaction((tx) => {
      this.repo.replacePrices(tx, partyId, prices, nowMs());
      const rows = this.repo.listPrices(partyId, tx);
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "party.set_prices",
          userId: actor.userId,
          entityType: "party",
          entityId: partyId,
          afterJson: JSON.stringify({ count: rows.length }),
        });
      }
      return rows;
    });

    return { prices: saved };
  }

  recordConsent(
    input: {
      partyId: string;
      purpose: ConsentPurpose;
      granted: boolean;
      source: ConsentSource;
    },
    actor?: IPartyActor,
  ): { consent: IPartyConsentRecord } {
    const existing = this.repo.getById(input.partyId);
    if (!existing) throw new CoreError("NOT_FOUND", "Party not found.");

    const consent = this.db.transaction((tx) => {
      const record = this.repo.insertConsent(tx, {
        ...input,
        userId: actor?.userId ?? null,
        recordedAt: nowMs(),
      });
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "party.consent",
          userId: actor.userId,
          entityType: "party",
          entityId: input.partyId,
          afterJson: JSON.stringify({ purpose: input.purpose, granted: input.granted }),
        });
      }
      return record;
    });

    return { consent };
  }
}
