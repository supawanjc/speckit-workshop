/**
 * Album Manager
 * Handles album operations including reordering and deletion
 */

class AlbumManager {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  /**
   * Reorder albums with new custom_order values
   * @param {Array<Object>} albumOrders - Array of { id, rank }
   * @returns {Object} Reorder result
   */
  reorderAlbums(albumOrders) {
    try {
      this.logger?.info('Reordering albums', { count: albumOrders.length });

      this.db.transaction(() => {
        for (const { id, rank } of albumOrders) {
          // Calculate custom_order value for stable sorting
          // Use rank as decimal: album-0 = 1.0, album-1 = 2.0, etc.
          const customOrder = rank + 1;

          const stmt = this.db.prepare('UPDATE albums SET custom_order = ? WHERE id = ?');
          stmt.run(customOrder, id);
        }
      })();

      this.logger?.info('Albums reordered successfully');

      return {
        success: true,
        updated_count: albumOrders.length,
      };
    } catch (error) {
      this.logger?.error('Reorder failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Delete an album
   * @param {string} albumId - Album ID to delete
   * @param {boolean} deletePhotos - Whether to also delete photos
   * @returns {Object} Delete result
   */
  deleteAlbum(albumId, deletePhotos = false) {
    try {
      this.logger?.info('Deleting album', { albumId, deletePhotos });

      this.db.transaction(() => {
        if (deletePhotos) {
          // Hard delete photos
          const stmt = this.db.prepare('DELETE FROM photos WHERE album_id = ?');
          stmt.run(albumId);
        } else {
          // Soft delete photos
          const stmt = this.db.prepare(
            'UPDATE photos SET is_deleted = 1, deleted_at = ? WHERE album_id = ?'
          );
          stmt.run(new Date().toISOString(), albumId);
        }

        // Soft delete album
        const albumStmt = this.db.prepare(
          'UPDATE albums SET is_deleted = 1, deleted_at = ? WHERE id = ?'
        );
        albumStmt.run(new Date().toISOString(), albumId);
      })();

      this.logger?.info('Album deleted successfully');

      return {
        success: true,
        deleted_count: 1,
      };
    } catch (error) {
      this.logger?.error('Delete failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get all albums, sorted by custom_order or date
   * @param {boolean} includeEmpty - Whether to include albums with 0 photos
   * @returns {Array<Object>} Array of albums
   */
  getAlbums(includeEmpty = true) {
    try {
      const query = `
        SELECT * FROM albums
        WHERE is_deleted = 0
        ${!includeEmpty ? 'AND photo_count > 0' : ''}
        ORDER BY custom_order IS NULL, custom_order ASC, start_date DESC
        LIMIT 10000
      `;

      const albums = this.db.prepare(query).all();
      this.logger?.debug(`Retrieved ${albums.length} albums`);
      return albums;
    } catch (error) {
      this.logger?.error('Get albums failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get album by ID
   * @param {string} albumId - Album ID
   * @returns {Object} Album object
   */
  getAlbumById(albumId) {
    try {
      const album = this.db.prepare('SELECT * FROM albums WHERE id = ? AND is_deleted = 0').get(
        albumId
      );
      return album;
    } catch (error) {
      this.logger?.error('Get album failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get photos in album with pagination
   * @param {string} albumId - Album ID
   * @param {number} limit - Number of photos to return
   * @param {number} offset - Offset for pagination
   * @returns {Array<Object>} Array of photos
   */
  getAlbumPhotos(albumId, limit = 100, offset = 0) {
    try {
      const photos = this.db
        .prepare(
          `
        SELECT * FROM photos
        WHERE album_id = ? AND is_deleted = 0
        ORDER BY date_taken DESC
        LIMIT ? OFFSET ?
      `
        )
        .all(albumId, limit, offset);

      return photos;
    } catch (error) {
      this.logger?.error('Get album photos failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Restore deleted album
   * @param {string} albumId - Album ID
   * @returns {Object} Restore result
   */
  restoreAlbum(albumId) {
    try {
      this.logger?.info('Restoring album', { albumId });

      this.db.transaction(() => {
        const albumStmt = this.db.prepare(
          'UPDATE albums SET is_deleted = 0, deleted_at = NULL WHERE id = ?'
        );
        albumStmt.run(albumId);

        const photoStmt = this.db.prepare(
          'UPDATE photos SET is_deleted = 0, deleted_at = NULL WHERE album_id = ?'
        );
        photoStmt.run(albumId);
      })();

      return { success: true };
    } catch (error) {
      this.logger?.error('Restore failed', { error: error.message });
      throw error;
    }
  }
}

module.exports = AlbumManager;
