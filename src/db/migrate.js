import { db } from "./db.js";

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      timezone TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      guild_id TEXT,
      channel_id TEXT,
      remind_at INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      delivered_at INTEGER,
      fail_reason TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_reminders_due
      ON reminders(delivered_at, remind_at);
  `);
}

