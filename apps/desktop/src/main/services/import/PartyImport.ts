import fs from "node:fs";
import { and, eq } from "drizzle-orm";
import {
  businessDateOf,
  CoreError,
  readPartyImportRows,
  type IParsedPartyImportRow,
  type IPartyDuplicateGroup,
  type IPartyImportCommitResult,
  type IPartyImportError,
  type IPartyImportPreview,
  type Paise,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import { newId, nowMs } from "../../db/ids";
import { consentRecord, party, partyLedgerEntry, partyPhone } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { PartyRepository } from "../../repositories/PartyRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import type { IAuditPort } from "../audit/AuditService";
import { LedgerService } from "../ledger/LedgerService";
import { PreviewStore } from "./PreviewStore";
import { readImportFileWithFingerprint } from "./readImportFile";

interface IKeptPartyPreview {
  rows: IParsedPartyImportRow[];
  errors: IPartyImportError[];
  duplicateGroups: IPartyDuplicateGroup[];
  openingTotalPaise: Paise;
  sourceFingerprint: string;
}

export interface IPartyImportOptions {
  readFile?: (filePath: string) => Uint8Array;
  nowMs?: () => number;
  ledger?: LedgerService;
}

function partyIdentityKey(name: string, primaryPhone: string | null): string {
  return `${name.trim().toLowerCase()}|${primaryPhone ?? ""}`;
}

export class PartyImportService {
  private readonly previews: PreviewStore<IKeptPartyPreview>;
  private readonly readFile: (filePath: string) => Uint8Array;
  private readonly now: () => number;
  private readonly ledger: LedgerService;
  private readonly parties: PartyRepository;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options: IPartyImportOptions = {},
  ) {
    this.readFile = options.readFile ?? ((filePath) => fs.readFileSync(filePath));
    this.now = options.nowMs ?? (() => nowMs());
    this.previews = new PreviewStore(this.now);
    this.ledger = options.ledger ?? new LedgerService(db, ctx);
    this.parties = new PartyRepository(db, ctx);
  }

  preview(input: { filePath: string }): IPartyImportPreview {
    const { rows: sheetRows, sourceFingerprint } = readImportFileWithFingerprint(
      input.filePath,
      this.readFile,
    );
    const profile = new SettingsRepository(this.db, this.ctx).get();
    const todayDate = businessDateOf(this.now(), profile.timeZone);
    const parsed = readPartyImportRows(sheetRows, { defaultAsOfDate: todayDate });

    const previewId = this.previews.put({
      rows: parsed.rows,
      errors: parsed.errors,
      duplicateGroups: parsed.duplicateGroups,
      openingTotalPaise: parsed.openingTotalPaise,
      sourceFingerprint,
    });

    return {
      previewId,
      rowsOk: parsed.rows.length,
      errors: parsed.errors,
      duplicateGroups: parsed.duplicateGroups,
      openingTotalPaise: parsed.openingTotalPaise,
    };
  }

  commit(
    input: { previewId: string; confirmedTotalPaise: Paise },
    actor?: { userId: string; audit?: IAuditPort },
  ): IPartyImportCommitResult {
    const kept = this.previews.get(input.previewId);

    if (kept.errors.length > 0) {
      throw new CoreError(
        "PREVIEW_HAS_ERRORS",
        `Fix ${kept.errors.length} error(s) in the file before importing.`,
      );
    }

    if (input.confirmedTotalPaise !== kept.openingTotalPaise) {
      throw new CoreError(
        "TOTAL_MISMATCH",
        "The total you typed does not match the file's opening balance total.",
      );
    }

    const batchId = `party-import-${kept.sourceFingerprint.slice(0, 32)}`;
    const atMs = this.now();

    const result = this.db.transaction((tx) => {
      // Idempotent check: if this exact file batch was already committed, post nothing new.
      const existingBatchRow = tx
        .select({ id: partyLedgerEntry.id })
        .from(partyLedgerEntry)
        .where(
          and(
            eq(partyLedgerEntry.businessId, this.ctx.businessId),
            eq(partyLedgerEntry.importBatchId, batchId),
          ),
        )
        .get();
      if (existingBatchRow) {
        return { partiesCreated: 0, openingEntries: 0 };
      }

      // Build lookup of existing parties (name + primary phone) so re-importing never duplicates.
      const existingParties = tx
        .select({ id: party.id, name: party.name })
        .from(party)
        .where(eq(party.businessId, this.ctx.businessId))
        .all();
      const existingPhones = tx
        .select({
          partyId: partyPhone.partyId,
          phone: partyPhone.phone,
          isPrimary: partyPhone.isPrimary,
        })
        .from(partyPhone)
        .where(eq(partyPhone.businessId, this.ctx.businessId))
        .all();

      const primaryPhoneByParty = new Map<string, string>();
      for (const phoneRow of existingPhones) {
        if (phoneRow.isPrimary === 1 || !primaryPhoneByParty.has(phoneRow.partyId)) {
          primaryPhoneByParty.set(phoneRow.partyId, phoneRow.phone);
        }
      }
      const existingKeys = new Set(
        existingParties.map((row) =>
          partyIdentityKey(row.name, primaryPhoneByParty.get(row.id) ?? null),
        ),
      );

      let partiesCreated = 0;
      let openingEntries = 0;

      for (const row of kept.rows) {
        const key = partyIdentityKey(row.name, row.phones[0]?.phone ?? null);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          const priceTierId = this.parties.resolvePriceTierId(row.tierCode, tx);
          const partyId = newId();

          tx.insert(party)
            .values({
              id: partyId,
              businessId: this.ctx.businessId,
              shopId: this.ctx.shopId,
              createdAt: atMs,
              updatedAt: atMs,
              partyType: row.type,
              name: row.name,
              address: row.address,
              area: row.area,
              pinCode: row.pinCode,
              gstin: row.gstin,
              priceTierId,
              creditLimitPaise: row.creditLimitPaise,
              creditDays: row.creditDays,
              referredByPartyId: null,
              notes: null,
              isActive: 1,
            })
            .run();

          for (const phoneItem of row.phones) {
            tx.insert(partyPhone)
              .values({
                id: newId(),
                businessId: this.ctx.businessId,
                shopId: this.ctx.shopId,
                createdAt: atMs,
                updatedAt: atMs,
                partyId,
                phone: phoneItem.phone,
                isPrimary: phoneItem.isPrimary ? 1 : 0,
              })
              .run();
          }

          tx.insert(consentRecord)
            .values({
              id: newId(),
              businessId: this.ctx.businessId,
              shopId: this.ctx.shopId,
              createdAt: atMs,
              updatedAt: atMs,
              partyId,
              purpose: "transactional",
              granted: 1,
              source: "import",
              recordedAt: atMs,
            })
            .run();

          partiesCreated += 1;

          if (row.openingBalancePaise !== 0) {
            this.ledger.postInTx(tx, {
              partyId,
              entryType: "opening_balance",
              amountPaise: row.openingBalancePaise,
              docType: "import_batch",
              docId: batchId,
              businessDate: row.asOfDate,
              note: "Imported opening balance",
              importBatchId: batchId,
              userId: actor?.userId ?? null,
              occurredAt: atMs,
            });
            openingEntries += 1;
          }
        }
      }

      if (actor?.audit && (partiesCreated > 0 || openingEntries > 0)) {
        actor.audit.record(tx, {
          action: "import.parties.commit",
          userId: actor.userId,
          entityType: "import_batch",
          entityId: batchId,
          afterJson: JSON.stringify({
            partiesCreated,
            openingEntries,
            openingTotalPaise: kept.openingTotalPaise,
          }),
        });
      }

      return { partiesCreated, openingEntries };
    });

    this.previews.forget(input.previewId);
    return result;
  }
}
