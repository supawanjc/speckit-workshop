/**
 * SQLite Database initialization and helpers
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const SCHEMA_VERSION = 1;

class PhotoDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  /**
   * Initialize database connection and run migrations
   */
  init() {
    try {
      // Create directory if it doesn't exist
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Open database
      this.db = new Database(this.dbPath);
      this.db.pragma('journal_mode = WAL');
      this.db.pragma('foreign_keys = ON');

      // Run migrations
      this.migrate();

      console.log(`Database initialized at ${this.dbPath}`);
      return true;
    } catch (error) {
      console.error('Database initialization error:', error);
      throw error;
    }
  }

  /**
   * Run database migrations
   */
  migrate() {
    // Check current schema version
    let currentVersion = 0;
    try {
      const result = this.db.prepare('PRAGMA user_version').get();
      currentVersion = result.user_version;
    } catch (error) {
      // Table doesn't exist yet, start from 0
    }

    if (currentVersion < SCHEMA_VERSION) {
      console.log(`Running migration from version ${currentVersion} to ${SCHEMA_VERSION}`);

      // Migration 1: Create base schema
      if (currentVersion < 1) {
        this.migrationV1();
      }

      // Update schema version
      this.db.pragma(`user_version = ${SCHEMA_VERSION}`);
    }
  }

  /**
   * Migration 1: Create initial schema
   */
  migrationV1() {
    const statements = [
      `
        CREATE TABLE IF NOT EXISTS albums (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          start_date TEXT,
          end_date TEXT,
          created_at TEXT NOT NULL,
          photo_count INTEGER DEFAULT 0,
          preview_photo_id TEXT,
          custom_order REAL,
          is_auto_generated INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          deleted_at TEXT,
          CONSTRAINT start_end_order CHECK (start_date <= end_date)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS photos (
          id TEXT PRIMARY KEY,
          album_id TEXT NOT NULL,
          file_path TEXT NOT NULL UNIQUE,
          filename TEXT NOT NULL,
          date_taken TEXT,
          thumbnail_path TEXT,
          width INTEGER,
          height INTEGER,
          checksum TEXT,
          imported_at TEXT NOT NULL,
          is_deleted INTEGER DEFAULT 0,
          deleted_at TEXT,
          FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS preferences (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `,
      // Indexes for common queries
      `CREATE INDEX IF NOT EXISTS idx_photos_album_id ON photos(album_id)`,
      `CREATE INDEX IF NOT EXISTS idx_photos_date_taken ON photos(date_taken)`,
      `CREATE INDEX IF NOT EXISTS idx_albums_start_date ON albums(start_date)`,
      `CREATE INDEX IF NOT EXISTS idx_albums_custom_order ON albums(custom_order)`,
      `CREATE INDEX IF NOT EXISTS idx_albums_is_deleted ON albums(is_deleted)`,
      `CREATE INDEX IF NOT EXISTS idx_photos_is_deleted ON photos(is_deleted)`,
    ];

    const transaction = this.db.transaction(() => {
      for (const statement of statements) {
        this.db.exec(statement);
      }
    });

    transaction();
    console.log('Schema version 1 created');
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
      console.log('Database closed');
    }
  }

  /**
   * Begin a transaction
   */
  transaction(callback) {
    return this.db.transaction(callback)();
  }

  /**
   * Execute a prepared statement
   */
  prepare(sql) {
    return this.db.prepare(sql);
  }

  /**
   * Get database instance (use with caution)
   */
  getInstance() {
    return this.db;
  }

  /**
   * Get database statistics for debugging
   */
  getStats() {
    const stats = {
      albums: this.db.prepare('SELECT COUNT(*) as count FROM albums WHERE is_deleted = 0').get(),
      photos: this.db.prepare('SELECT COUNT(*) as count FROM photos WHERE is_deleted = 0').get(),
      deletedAlbums: this.db.prepare('SELECT COUNT(*) as count FROM albums WHERE is_deleted = 1').get(),
      deletedPhotos: this.db.prepare('SELECT COUNT(*) as count FROM photos WHERE is_deleted = 1').get(),
    };
    return stats;
  }
}

module.exports = PhotoDatabase;
