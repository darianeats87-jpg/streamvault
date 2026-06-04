const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'streamvault.db');

// Ensure data directory exists
const fs = require('fs');
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── SCHEMA ──────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    email      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password   TEXT    NOT NULL,
    avatar     TEXT    DEFAULT NULL,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tmdb_id    INTEGER NOT NULL,
    media_type TEXT    NOT NULL CHECK(media_type IN ('movie','tv')),
    title      TEXT    NOT NULL,
    poster     TEXT,
    year       TEXT,
    rating     REAL,
    added_at   INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(user_id, tmdb_id, media_type)
  );

  CREATE TABLE IF NOT EXISTS watch_history (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tmdb_id      INTEGER NOT NULL,
    media_type   TEXT    NOT NULL CHECK(media_type IN ('movie','tv')),
    title        TEXT    NOT NULL,
    poster       TEXT,
    season       INTEGER DEFAULT NULL,
    episode      INTEGER DEFAULT NULL,
    progress     REAL    DEFAULT 0,
    timestamp_s  REAL    DEFAULT 0,
    duration_s   REAL    DEFAULT 0,
    watched_at   INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(user_id, tmdb_id, media_type, season, episode)
  );

  CREATE INDEX IF NOT EXISTS idx_watchlist_user    ON watchlist(user_id);
  CREATE INDEX IF NOT EXISTS idx_history_user      ON watch_history(user_id);
  CREATE INDEX IF NOT EXISTS idx_history_watched   ON watch_history(watched_at DESC);
`);

module.exports = db;
