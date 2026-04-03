/**
 * database.js
 *
 * Uses `sql.js` — a pure JavaScript port of SQLite.
 * No native compilation required, works on Windows without Visual Studio.
 *
 * Persistence: the DB is loaded from / saved to a binary file on disk.
 * We auto-save after every write operation via a thin wrapper.
 */

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/finance.db');

// Ensure the data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// sql.js initialises asynchronously, so we expose a promise that resolves
// to the wrapped db object. All models await getDb() before use.
let _db = null;

async function getDb() {
  if (_db) return _db;

  const SQL = await initSqlJs();

  // Load existing DB file, or start fresh
  let sqliteDb;
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    sqliteDb = new SQL.Database(fileBuffer);
  } else {
    sqliteDb = new SQL.Database();
  }

  // Persist to disk after every mutating operation
  function save() {
    const data = sqliteDb.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }

  // ── Schema ──────────────────────────────────────────────────────────────────
  sqliteDb.run(`PRAGMA foreign_keys = ON;`);

  sqliteDb.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('viewer', 'analyst', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS financial_records (
      id TEXT PRIMARY KEY,
      amount REAL NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_by TEXT NOT NULL,
      deleted_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_records_type     ON financial_records(type);
    CREATE INDEX IF NOT EXISTS idx_records_category ON financial_records(category);
    CREATE INDEX IF NOT EXISTS idx_records_date     ON financial_records(date);
    CREATE INDEX IF NOT EXISTS idx_records_deleted  ON financial_records(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_status     ON users(status);
  `);
  save();

  // ── Compatibility wrapper ───────────────────────────────────────────────────
  // Mimics the better-sqlite3 synchronous API used throughout the models,
  // so no other file needs to change.
  _db = {
    /**
     * prepare(sql) returns an object with:
     *   .run(...params)  → { changes }
     *   .get(...params)  → first row object | undefined
     *   .all(...params)  → array of row objects
     */
    prepare(sql) {
      return {
        run(...params) {
          sqliteDb.run(sql, params);
          save();
          return { changes: sqliteDb.getRowsModified() };
        },
        get(...params) {
          const stmt = sqliteDb.prepare(sql);
          stmt.bind(params);
          if (stmt.step()) {
            const row = stmt.getAsObject();
            stmt.free();
            return row;
          }
          stmt.free();
          return undefined;
        },
        all(...params) {
          const results = [];
          const stmt = sqliteDb.prepare(sql);
          stmt.bind(params);
          while (stmt.step()) {
            results.push(stmt.getAsObject());
          }
          stmt.free();
          return results;
        }
      };
    },

    /** Execute one or more SQL statements with no return value */
    exec(sql) {
      sqliteDb.run(sql);
      save();
    },

    /** No-op: kept for call-site compatibility */
    pragma() {}
  };

  return _db;
}

// Export the promise — models call: const db = await getDb();
module.exports = { getDb };
