import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { applySchema } from './schema.js';
import { seedDatabase } from './seed.js';

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

export function getDefaultDbPath(): string {
  return process.env.DATABASE_PATH || path.resolve(process.cwd(), 'data', 'kilo.db');
}

export function initDb(dbPath?: string, options?: { seed?: boolean }): Database.Database {
  const targetPath = dbPath ?? getDefaultDbPath();

  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  applySchema(db);

  if (options?.seed !== false) {
    seedDatabase(db);
  }

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}
