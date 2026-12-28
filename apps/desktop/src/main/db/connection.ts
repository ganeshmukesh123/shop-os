import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrateValidated } from "./migrateValidated";
import * as schema from "./schema";

export type DB = BetterSQLite3Database<typeof schema>;
/** A database handle or an open transaction; repositories accept either. */
export type Handle = DB | Parameters<Parameters<DB["transaction"]>[0]>[0];

export interface IConnection {
  sqlite: Database.Database;
  db: DB;
}

export interface IOpenOptions {
  /** Folder holding the generated SQL migrations. */
  migrationsFolder: string;
  /**
   * Encryption hook (research D4). Not used in the MVP: SQLCipher is deferred, so a key here
   * is ignored. This is the single place a key would be applied.
   */
  encryptionKey?: string;
}

/** WAL for files (not for in-memory test databases) and foreign keys on. */
export function applyConnectionPragmas(sqlite: Database.Database): void {
  // if (opts.encryptionKey) sqlite.pragma(`key='${opts.encryptionKey}'`); // SQLCipher builds only
  const isFileDatabase = sqlite.memory === false;
  if (isFileDatabase) {
    sqlite.pragma("journal_mode = WAL");
  }
  sqlite.pragma("foreign_keys = ON");
}

/** Run pending migrations on an open SQLite handle and wrap it for Drizzle. */
export function migrateConnection(
  sqlite: Database.Database,
  migrationsFolder: string,
): IConnection {
  const db = drizzle(sqlite, { schema });
  migrateWithForeignKeysOff(sqlite, migrationsFolder);
  return { sqlite, db };
}

/** Open (or create) the database, set WAL + foreign keys, and run pending migrations. */
export function openDatabase(file: string, opts: IOpenOptions): IConnection {
  const sqlite = new Database(file);
  try {
    applyConnectionPragmas(sqlite);
    return migrateConnection(sqlite, opts.migrationsFolder);
  } catch (setupError) {
    try {
      sqlite.close();
    } catch {
      // Preserve the original setup error if closing also fails.
    }
    throw setupError;
  }
}

/**
 * Rebuilding a table that other tables reference (SQLite's create-copy-drop-rename) is only safe
 * with foreign keys off, and `PRAGMA foreign_keys` does nothing inside a transaction. Drizzle runs
 * every pending migration in one transaction, so the switch is made here, before it begins. A
 * foreign key check before Drizzle commits rejects broken references and rolls back the upgrade.
 */
function migrateWithForeignKeysOff(sqlite: Database.Database, migrationsFolder: string): void {
  sqlite.pragma("foreign_keys = OFF");
  try {
    migrateValidated(sqlite, migrationsFolder);
  } finally {
    sqlite.pragma("foreign_keys = ON");
  }
}
