import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  CoreError,
  type ConsentPurpose,
  type ConsentSource,
  type IParty,
  type IPartyConsentRecord,
  type IPartyPhone,
  type IPartyPriceRow,
  type Paise,
  type PartyType,
} from "@shopos/core";
import type { DB, Handle } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import {
  consentRecord,
  itemVariant,
  party,
  partyBalance,
  partyPhone,
  partyPrice,
  priceTier,
} from "../db/schema";
import type { ICtx } from "../db/seed";

export interface IInsertPartyRecord {
  id: string;
  type: PartyType;
  name: string;
  address: string | null;
  area: string | null;
  pinCode: string | null;
  gstin: string | null;
  priceTierId: string;
  creditLimitPaise: Paise | null;
  creditDays: number | null;
  referredByPartyId: string | null;
  notes: string | null;
  nowMs: number;
}

export class PartyRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  resolvePriceTierId(tierCode?: string, tx: Handle = this.db): string {
    if (tierCode) {
      const normalized = tierCode.trim();
      const matched = tx
        .select({ id: priceTier.id })
        .from(priceTier)
        .where(
          and(
            eq(priceTier.businessId, this.ctx.businessId),
            sql`lower(${priceTier.code}) = lower(${normalized})`,
          ),
        )
        .get();
      if (!matched) throw new CoreError("INVALID_FIELD", `Unknown price tier: ${tierCode}`);
      return matched.id;
    }
    const defaultTier = tx
      .select({ id: priceTier.id })
      .from(priceTier)
      .where(and(eq(priceTier.businessId, this.ctx.businessId), eq(priceTier.isDefault, 1)))
      .get();
    if (!defaultTier) throw new CoreError("INTERNAL", "Default price tier not found.");
    return defaultTier.id;
  }

  insertParty(tx: Handle, input: IInsertPartyRecord): void {
    tx.insert(party)
      .values({
        id: input.id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.nowMs,
        updatedAt: input.nowMs,
        partyType: input.type,
        name: input.name,
        address: input.address,
        area: input.area,
        pinCode: input.pinCode,
        gstin: input.gstin,
        priceTierId: input.priceTierId,
        creditLimitPaise: input.creditLimitPaise,
        creditDays: input.creditDays,
        referredByPartyId: input.referredByPartyId,
        notes: input.notes,
        isActive: 1,
      })
      .run();
  }

  updateParty(
    tx: Handle,
    id: string,
    fields: Partial<Omit<IInsertPartyRecord, "id" | "nowMs">> & { updatedAt: number },
  ): void {
    const patch: Record<string, unknown> = { updatedAt: fields.updatedAt };
    if (fields.type !== undefined) patch.partyType = fields.type;
    if (fields.name !== undefined) patch.name = fields.name;
    if (fields.address !== undefined) patch.address = fields.address;
    if (fields.area !== undefined) patch.area = fields.area;
    if (fields.pinCode !== undefined) patch.pinCode = fields.pinCode;
    if (fields.gstin !== undefined) patch.gstin = fields.gstin;
    if (fields.priceTierId !== undefined) patch.priceTierId = fields.priceTierId;
    if (fields.creditLimitPaise !== undefined) patch.creditLimitPaise = fields.creditLimitPaise;
    if (fields.creditDays !== undefined) patch.creditDays = fields.creditDays;
    if (fields.referredByPartyId !== undefined) patch.referredByPartyId = fields.referredByPartyId;
    if (fields.notes !== undefined) patch.notes = fields.notes;

    tx.update(party)
      .set(patch)
      .where(and(eq(party.businessId, this.ctx.businessId), eq(party.id, id)))
      .run();
  }

  setActive(tx: Handle, id: string, isActive: boolean, updatedAt: number): void {
    tx.update(party)
      .set({ isActive: isActive ? 1 : 0, updatedAt })
      .where(and(eq(party.businessId, this.ctx.businessId), eq(party.id, id)))
      .run();
  }

  replacePhones(
    tx: Handle,
    partyId: string,
    phones: ReadonlyArray<{ phone: string; isPrimary: boolean }>,
    atMs: number,
  ): void {
    tx.delete(partyPhone).where(eq(partyPhone.partyId, partyId)).run();
    for (const phoneRow of phones) {
      tx.insert(partyPhone)
        .values({
          id: newId(),
          businessId: this.ctx.businessId,
          shopId: this.ctx.shopId,
          createdAt: atMs,
          updatedAt: atMs,
          partyId,
          phone: phoneRow.phone,
          isPrimary: phoneRow.isPrimary ? 1 : 0,
        })
        .run();
    }
  }

  findOtherPartiesByPhones(
    phones: readonly string[],
    excludePartyId?: string,
    tx: Handle = this.db,
  ): Array<{ partyId: string; partyName: string; phone: string }> {
    if (phones.length === 0) return [];
    const conditions = [
      eq(partyPhone.businessId, this.ctx.businessId),
      inArray(partyPhone.phone, [...phones]),
    ];
    if (excludePartyId) conditions.push(ne(partyPhone.partyId, excludePartyId));
    return tx
      .select({
        partyId: party.id,
        partyName: party.name,
        phone: partyPhone.phone,
      })
      .from(partyPhone)
      .innerJoin(party, eq(partyPhone.partyId, party.id))
      .where(and(...conditions))
      .all();
  }

  getById(id: string, tx: Handle = this.db): IParty | null {
    const row = tx
      .select({
        id: party.id,
        type: party.partyType,
        name: party.name,
        address: party.address,
        area: party.area,
        pinCode: party.pinCode,
        gstin: party.gstin,
        priceTierId: party.priceTierId,
        tierCode: priceTier.code,
        creditLimitPaise: party.creditLimitPaise,
        creditDays: party.creditDays,
        referredByPartyId: party.referredByPartyId,
        notes: party.notes,
        isActive: party.isActive,
        createdAt: party.createdAt,
        updatedAt: party.updatedAt,
      })
      .from(party)
      .innerJoin(priceTier, eq(party.priceTierId, priceTier.id))
      .where(and(eq(party.businessId, this.ctx.businessId), eq(party.id, id)))
      .get();
    if (!row) return null;
    return { ...row, type: row.type as PartyType, isActive: row.isActive === 1 };
  }

  listPhones(partyId: string, tx: Handle = this.db): IPartyPhone[] {
    return tx
      .select({
        id: partyPhone.id,
        phone: partyPhone.phone,
        isPrimary: partyPhone.isPrimary,
      })
      .from(partyPhone)
      .where(eq(partyPhone.partyId, partyId))
      .orderBy(desc(partyPhone.isPrimary), asc(partyPhone.createdAt))
      .all()
      .map((row) => ({ ...row, isPrimary: row.isPrimary === 1 }));
  }

  searchParties(
    input: { query?: string; type?: PartyType; includeInactive?: boolean; limit: number },
    tx: Handle = this.db,
  ): Array<{
    id: string;
    name: string;
    type: PartyType;
    primaryPhone: string | null;
    balancePaise: Paise;
    creditLimitPaise: Paise | null;
    creditDays: number | null;
    isActive: boolean;
  }> {
    const conditions = [eq(party.businessId, this.ctx.businessId)];
    if (!input.includeInactive) conditions.push(eq(party.isActive, 1));
    if (input.type) conditions.push(eq(party.partyType, input.type));

    const trimmedQuery = (input.query ?? "").trim();
    if (trimmedQuery) {
      const namePattern = `%${trimmedQuery}%`;
      const phoneDigits = trimmedQuery.replace(/\D/g, "");
      if (phoneDigits.length > 0) {
        const phonePattern = `%${phoneDigits}%`;
        conditions.push(
          sql`(${party.name} like ${namePattern} collate nocase or exists (select 1 from party_phone where party_phone.party_id = ${party.id} and party_phone.phone like ${phonePattern}))`,
        );
      } else {
        conditions.push(sql`${party.name} like ${namePattern} collate nocase`);
      }
    }

    const rows = tx
      .select({
        id: party.id,
        name: party.name,
        type: party.partyType,
        creditLimitPaise: party.creditLimitPaise,
        creditDays: party.creditDays,
        isActive: party.isActive,
        balancePaise: sql<number>`coalesce(${partyBalance.balancePaise}, 0)`,
        primaryPhone: sql<
          string | null
        >`(select phone from party_phone where party_phone.party_id = ${party.id} order by is_primary desc, created_at asc limit 1)`,
      })
      .from(party)
      .leftJoin(partyBalance, eq(partyBalance.partyId, party.id))
      .where(and(...conditions))
      .orderBy(sql`${party.name} collate nocase asc`)
      .limit(input.limit)
      .all();

    return rows.map((row) => ({
      ...row,
      type: row.type as PartyType,
      balancePaise: Number(row.balancePaise),
      isActive: row.isActive === 1,
    }));
  }

  replacePrices(
    tx: Handle,
    partyId: string,
    prices: ReadonlyArray<{ itemId: string; pricePaise: Paise }>,
    atMs = nowMs(),
  ): void {
    tx.delete(partyPrice).where(eq(partyPrice.partyId, partyId)).run();
    for (const row of prices) {
      tx.insert(partyPrice)
        .values({
          id: newId(),
          businessId: this.ctx.businessId,
          shopId: this.ctx.shopId,
          createdAt: atMs,
          updatedAt: atMs,
          partyId,
          variantId: row.itemId,
          pricePaise: row.pricePaise,
        })
        .run();
    }
  }

  listPrices(partyId: string, tx: Handle = this.db): IPartyPriceRow[] {
    return tx
      .select({
        itemId: partyPrice.variantId,
        itemName: itemVariant.displayName,
        pricePaise: partyPrice.pricePaise,
      })
      .from(partyPrice)
      .innerJoin(itemVariant, eq(partyPrice.variantId, itemVariant.id))
      .where(eq(partyPrice.partyId, partyId))
      .orderBy(asc(itemVariant.displayName))
      .all();
  }

  insertConsent(
    tx: Handle,
    input: {
      partyId: string;
      purpose: ConsentPurpose;
      granted: boolean;
      source: ConsentSource;
      userId?: string | null;
      recordedAt: number;
    },
  ): IPartyConsentRecord {
    const id = newId();
    tx.insert(consentRecord)
      .values({
        id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.recordedAt,
        updatedAt: input.recordedAt,
        partyId: input.partyId,
        purpose: input.purpose,
        granted: input.granted ? 1 : 0,
        recordedAt: input.recordedAt,
        source: input.source,
        noticeVersion: null,
        userId: input.userId ?? null,
      })
      .run();
    return {
      id,
      partyId: input.partyId,
      purpose: input.purpose,
      granted: input.granted,
      recordedAt: input.recordedAt,
      source: input.source,
      noticeVersion: null,
    };
  }

  listConsents(partyId: string, tx: Handle = this.db): IPartyConsentRecord[] {
    return tx
      .select({
        id: consentRecord.id,
        partyId: consentRecord.partyId,
        purpose: consentRecord.purpose,
        granted: consentRecord.granted,
        recordedAt: consentRecord.recordedAt,
        source: consentRecord.source,
        noticeVersion: consentRecord.noticeVersion,
      })
      .from(consentRecord)
      .where(eq(consentRecord.partyId, partyId))
      .orderBy(asc(consentRecord.recordedAt), asc(consentRecord.createdAt))
      .all()
      .map((row) => ({
        ...row,
        purpose: row.purpose as ConsentPurpose,
        granted: row.granted === 1,
        source: row.source as ConsentSource,
      }));
  }
}
