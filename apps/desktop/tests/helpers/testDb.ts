import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase, type IConnection } from "../../src/main/db/connection";
import { ensureSeed, type ICtx } from "../../src/main/db/seed";

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS = path.resolve(here, "../../drizzle");

export interface ITestDb extends IConnection {
  ctx: ICtx;
}

/** In-memory SQLite with every migration applied and the first-run seed done. */
export function createTestDb(): ITestDb {
  const conn = openDatabase(":memory:", { migrationsFolder: MIGRATIONS });
  const ctx = ensureSeed(conn.db);
  return { ...conn, ctx };
}
