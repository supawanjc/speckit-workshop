/**
 * Photo Indexer
 * Groups photos by date and creates/updates albums
 */

const { v4: uuidv4 } = require('uuid');

const DEFAULT_GROUPING = 'monthly'; // 'monthly' or 'yearly'

class PhotoIndexer {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
    this.grouping = DEFAULT_GROUPING;
  }

  /**
   * Index all unindexed photos and create/update albums
   * @returns {Object} Indexing result with counts
   */
  indexPhotos() {
    const startTime = performance.now();

    try {
      this.logger?.info('Indexing started', { grouping: this.grouping });

      // Get all photos without album assignment
      const unindexedPhotos = this.db
        .prepare(
          `
        SELECT id, date_taken, filename FROM photos
        WHERE album_id IS NULL OR album_id = ''
        ORDER BY date_taken ASC
      `
        )
        .all();

      this.logger?.info(`Found ${unindexedPhotos.length} unindexed photos`);

      if (unindexedPhotos.length === 0) {
        return {
          success: true,
          indexed_count: 0,
          albums_created: 0,
          duration_ms: Math.round(performance.now() - startTime),
        };
      }

      // Group photos by date range
      const groupedPhotos = this.groupPhotosByDate(unindexedPhotos);

      this.logger?.info(`Created ${Object.keys(groupedPhotos).length} album groups`);

      // Create/update albums
      let albumsCreated = 0;
      let albumsUpdated = 0;

      this.db.transaction(() => {
        for (const [albumKey, photos] of Object.entries(groupedPhotos)) {
          const { albumId, startDate, endDate, albumName } = this.parseAlbumKey(albumKey);

          // Check if album exists
          const existing = this.db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId);

          if (existing) {
            // Update photo count
            albumsUpdated++;
            this.logger?.debug(`Album updated: ${albumName}`);
          } else {
            // Create new album
            const stmt = this.db.prepare(`
              INSERT INTO albums (
                id, name, start_date, end_date, created_at,
                photo_count, is_auto_generated, is_deleted
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);

            stmt.run(
              albumId,
              albumName,
              startDate,
              endDate,
              new Date().toISOString(),
              0,
              1, // auto-generated
              0
            );

            albumsCreated++;
            this.logger?.debug(`Album created: ${albumName}`);
          }

          // Assign photos to album
          const photoIds = photos.map((p) => p.id);
          this.assignPhotosToAlbum(albumId, photoIds);

          // Update preview thumbnail
          this.updateAlbumPreview(albumId);

          // Update photo count
          this.updateAlbumPhotoCount(albumId);
        }
      })();

      const duration = performance.now() - startTime;
      this.logger?.info('Indexing completed', {
        indexed: unindexedPhotos.length,
        albums_created: albumsCreated,
        albums_updated: albumsUpdated,
        duration: duration.toFixed(2),
      });

      return {
        success: true,
        indexed_count: unindexedPhotos.length,
        albums_created: albumsCreated,
        albums_updated: albumsUpdated,
        duration_ms: Math.round(duration),
      };
    } catch (error) {
      this.logger?.error('Indexing failed', { error: error.message });
      return {
        success: false,
        indexed_count: 0,
        albums_created: 0,
        duration_ms: Math.round(performance.now() - startTime),
        error: error.message,
      };
    }
  }

  /**
   * Group photos by date range
   * @param {Array} photos - Array of photo objects
   * @returns {Object} Grouped photos by album key
   */
  groupPhotosByDate(photos) {
    const grouped = {};

    for (const photo of photos) {
      const albumKey = this.getAlbumKey(new Date(photo.date_taken));
      if (!grouped[albumKey]) {
        grouped[albumKey] = [];
      }
      grouped[albumKey].push(photo);
    }

    return grouped;
  }

  /**
   * Get album key for a date
   * @param {Date} date - Date to get album for
   * @returns {string} Album key
   */
  getAlbumKey(date) {
    if (this.grouping === 'yearly') {
      return `${date.getFullYear()}`;
    }

    // Default: monthly
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  /**
   * Parse album key to extract metadata
   * @param {string} albumKey - Album key
   * @returns {Object} Album metadata
   */
  parseAlbumKey(albumKey) {
    const parts = albumKey.split('-');

    let startDate, endDate, albumName, albumId;

    if (parts.length === 1) {
      // Yearly: "2025"
      const year = parseInt(parts[0]);
      startDate = new Date(year, 0, 1).toISOString().split('T')[0];
      endDate = new Date(year, 11, 31).toISOString().split('T')[0];
      albumName = new Date(year, 0, 1).toLocaleDateString('en-US', {
        year: 'numeric',
      });
      albumId = `album-${albumKey}`;
    } else {
      // Monthly: "2025-01"
      const year = parseInt(parts[0]);
      const month = parseInt(parts[1]) - 1;
      startDate = new Date(year, month, 1).toISOString().split('T')[0];
      endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];
      albumName = new Date(year, month, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      albumId = `album-${albumKey}`;
    }

    return { albumId, startDate, endDate, albumName };
  }

  /**
   * Assign photos to album
   * @param {string} albumId - Album ID
   * @param {Array<string>} photoIds - Array of photo IDs
   */
  assignPhotosToAlbum(albumId, photoIds) {
    if (photoIds.length === 0) return;

    const placeholders = photoIds.map(() => '?').join(',');
    const stmt = this.db.prepare(`
      UPDATE photos SET album_id = ? WHERE id IN (${placeholders})
    `);

    stmt.run(albumId, ...photoIds);
  }

  /**
   * Update album preview thumbnail
   * @param {string} albumId - Album ID
   */
  updateAlbumPreview(albumId) {
    const photo = this.db
      .prepare('SELECT id FROM photos WHERE album_id = ? LIMIT 1')
      .get(albumId);

    if (photo) {
      const stmt = this.db.prepare('UPDATE albums SET preview_photo_id = ? WHERE id = ?');
      stmt.run(photo.id, albumId);
    }
  }

  /**
   * Update album photo count
   * @param {string} albumId - Album ID
   */
  updateAlbumPhotoCount(albumId) {
    const result = this.db
      .prepare('SELECT COUNT(*) as count FROM photos WHERE album_id = ? AND is_deleted = 0')
      .get(albumId);

    const stmt = this.db.prepare('UPDATE albums SET photo_count = ? WHERE id = ?');
    stmt.run(result.count, albumId);
  }

  /**
   * Re-index all photos (in case of changes)
   */
  reindex() {
    // Reset album assignments
    this.db.prepare('UPDATE photos SET album_id = NULL WHERE is_auto_generated = 1').run();

    return this.indexPhotos();
  }

  /**
   * Set grouping strategy
   * @param {string} strategy - 'monthly' or 'yearly'
   */
  setGrouping(strategy) {
    if (!['monthly', 'yearly'].includes(strategy)) {
      throw new Error('Invalid grouping strategy. Use "monthly" or "yearly".');
    }
    this.grouping = strategy;
  }
}

module.exports = PhotoIndexer;
