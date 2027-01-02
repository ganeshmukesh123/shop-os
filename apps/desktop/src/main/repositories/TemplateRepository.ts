import { and, asc, eq } from "drizzle-orm";
import type { IMessageTemplateRecord, MessageLanguage, MessageTemplateKind } from "@shopos/core";
import type { DB } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import { messageTemplate } from "../db/schema";
import type { ICtx } from "../db/seed";

export class TemplateRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  list(kind?: MessageTemplateKind): IMessageTemplateRecord[] {
    const conditions = [eq(messageTemplate.businessId, this.ctx.businessId)];
    if (kind) conditions.push(eq(messageTemplate.kind, kind));
    return this.db
      .select()
      .from(messageTemplate)
      .where(and(...conditions))
      .orderBy(asc(messageTemplate.kind), asc(messageTemplate.language), asc(messageTemplate.code))
      .all()
      .map((row) => ({
        id: row.id,
        code: row.code,
        kind: row.kind as MessageTemplateKind,
        language: row.language as MessageLanguage,
        body: row.body,
        isActive: row.isActive === 1,
      }));
  }

  findByCode(code: string): IMessageTemplateRecord | null {
    const row = this.db
      .select()
      .from(messageTemplate)
      .where(
        and(eq(messageTemplate.businessId, this.ctx.businessId), eq(messageTemplate.code, code)),
      )
      .get();
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      kind: row.kind as MessageTemplateKind,
      language: row.language as MessageLanguage,
      body: row.body,
      isActive: row.isActive === 1,
    };
  }

  upsert(input: {
    code: string;
    kind: MessageTemplateKind;
    language: MessageLanguage;
    body: string;
    isActive: boolean;
  }): void {
    const atMs = nowMs();
    this.db
      .insert(messageTemplate)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        code: input.code,
        kind: input.kind,
        language: input.language,
        body: input.body,
        isActive: input.isActive ? 1 : 0,
      })
      .onConflictDoUpdate({
        target: [messageTemplate.businessId, messageTemplate.code],
        set: {
          kind: input.kind,
          language: input.language,
          body: input.body,
          isActive: input.isActive ? 1 : 0,
          updatedAt: atMs,
        },
      })
      .run();
  }
}
