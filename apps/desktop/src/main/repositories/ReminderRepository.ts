import { and, desc, eq } from "drizzle-orm";
import type { IReminderLogRecord, MessageLanguage, ReminderLogKind } from "@shopos/core";
import type { DB, Handle } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import { reminderLog } from "../db/schema";
import type { ICtx } from "../db/seed";

export class ReminderRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  insertLog(
    input: {
      partyId: string;
      kind: ReminderLogKind;
      templateCode: string | null;
      language: MessageLanguage | null;
      channel: "whatsapp_link" | "print";
      phone: string;
      amountPaise: number;
      userId: string | null;
      preparedAt?: number;
    },
    tx: Handle = this.db,
  ): IReminderLogRecord {
    const id = newId();
    const preparedAt = input.preparedAt ?? nowMs();
    tx.insert(reminderLog)
      .values({
        id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: preparedAt,
        updatedAt: preparedAt,
        partyId: input.partyId,
        kind: input.kind,
        templateCode: input.templateCode ?? "",
        language: input.language ?? "en",
        channel: input.channel,
        phone: input.phone,
        amountPaise: input.amountPaise,
        preparedAt,
        userId: input.userId,
      })
      .run();
    return {
      id,
      partyId: input.partyId,
      kind: input.kind,
      templateCode: input.templateCode,
      language: input.language,
      channel: input.channel,
      phone: input.phone,
      amountPaise: input.amountPaise,
      preparedAt,
    };
  }

  listLogs(partyId?: string): IReminderLogRecord[] {
    const conditions = [eq(reminderLog.businessId, this.ctx.businessId)];
    if (partyId) conditions.push(eq(reminderLog.partyId, partyId));
    return this.db
      .select()
      .from(reminderLog)
      .where(and(...conditions))
      .orderBy(desc(reminderLog.preparedAt))
      .all()
      .map((row) => ({
        id: row.id,
        partyId: row.partyId,
        kind: row.kind as ReminderLogKind,
        templateCode: row.templateCode,
        language: (row.language as MessageLanguage | null) ?? null,
        channel: row.channel as "whatsapp_link" | "print",
        phone: row.phone,
        amountPaise: row.amountPaise,
        preparedAt: row.preparedAt,
      }));
  }
}
