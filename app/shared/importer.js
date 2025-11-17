/**
 * Photo Importer
 * Handles recursive folder scanning, EXIF extraction, and photo metadata indexing
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const piexif = require('piexifjs');

const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff'];

class PhotoImporter {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
    this.importedCount = 0;
    this.errorCount = 0;
    this.errors = [];
  }

  /**
   * Import photos from specified folders
   * @param {Array<string>} folders - Array of folder paths to scan
   * @param {boolean} recursive - Whether to scan recursively
   * @param {Function} progressCallback - Callback for progress updates
   * @returns {Object} Import result with counts and errors
   */
  async import(folders, recursive = true, progressCallback = null) {
    const startTime = performance.now();
    this.importedCount = 0;
    this.errorCount = 0;
    this.errors = [];

    try {
      this.logger?.info('Import started', { folders, recursive });

      // Collect all files from specified folders
      const allFiles = [];
      for (const folder of folders) {
        if (!fs.existsSync(folder)) {
          const error = `Folder not found: ${folder}`;
          this.logger?.warn(error);
          this.errors.push({ path: folder, error });
          continue;
        }

        const files = this.scanFolder(folder, recursive);
        allFiles.push(...files);
      }

      this.logger?.info(`Found ${allFiles.length} photos to import`);

      // Process files
      for (let i = 0; i < allFiles.length; i++) {
        const filePath = allFiles[i];

        if (progressCallback) {
          progressCallback({
            current: i + 1,
            total: allFiles.length,
            status: 'importing',
            currentFile: path.basename(filePath),
          });
        }

        await this.importPhoto(filePath);
      }

      const duration = performance.now() - startTime;
      this.logger?.info('Import completed', {
        imported: this.importedCount,
        errors: this.errorCount,
        duration: duration.toFixed(2),
      });

      return {
        success: true,
        imported_count: this.importedCount,
        error_count: this.errorCount,
        errors: this.errors,
        import_time_ms: Math.round(duration),
      };
    } catch (error) {
      this.logger?.error('Import failed', { error: error.message });
      return {
        success: false,
        imported_count: this.importedCount,
        error_count: this.errorCount,
        errors: [...this.errors, { error: error.message }],
        import_time_ms: Math.round(performance.now() - startTime),
      };
    }
  }

  /**
   * Scan folder for image files
   * @param {string} folderPath - Path to folder
   * @param {boolean} recursive - Whether to scan recursively
   * @returns {Array<string>} Array of file paths
   */
  scanFolder(folderPath, recursive = true) {
    const files = [];

    try {
      const entries = fs.readdirSync(folderPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(folderPath, entry.name);

        if (entry.isDirectory()) {
          if (recursive) {
            files.push(...this.scanFolder(fullPath, recursive));
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (SUPPORTED_EXTENSIONS.includes(ext)) {
            files.push(fullPath);
          }
        }
      }
    } catch (error) {
      this.logger?.warn(`Error scanning folder ${folderPath}:`, error.message);
    }

    return files;
  }

  /**
   * Import a single photo file
   * @param {string} filePath - Full path to photo file
   */
  async importPhoto(filePath) {
    try {
      // Check if file already exists (by checksum)
      const checksum = this.calculateChecksum(filePath);
      const existing = this.db
        .prepare('SELECT id FROM photos WHERE checksum = ?')
        .get(checksum);

      if (existing) {
        this.logger?.debug(`Photo already imported: ${filePath}`);
        return;
      }

      // Extract metadata
      const metadata = this.extractMetadata(filePath);

      // Generate photo ID
      const photoId = `photo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Insert into database
      const stmt = this.db.prepare(`
        INSERT INTO photos (
          id, album_id, file_path, filename, date_taken, width, height,
          checksum, imported_at, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        photoId,
        '', // album_id will be set by indexer
        filePath,
        path.basename(filePath),
        metadata.dateTaken,
        metadata.width,
        metadata.height,
        checksum,
        new Date().toISOString(),
        0
      );

      this.importedCount++;
      this.logger?.debug(`Photo imported: ${filePath}`);
    } catch (error) {
      this.errorCount++;
      this.errors.push({ path: filePath, error: error.message });
      this.logger?.warn(`Failed to import photo: ${filePath}`, error.message);
    }
  }

  /**
   * Extract metadata from photo file
   * @param {string} filePath - Path to photo file
   * @returns {Object} Metadata object with dateTaken, width, height
   */
  extractMetadata(filePath) {
    const metadata = {
      dateTaken: null,
      width: null,
      height: null,
    };

    try {
      // Try to extract EXIF data
      const data = fs.readFileSync(filePath);
      const exifData = this.parseExif(data);

      if (exifData.DateTime) {
        metadata.dateTaken = this.normalizeDate(exifData.DateTime);
      }

      if (exifData.ImageWidth && exifData.ImageLength) {
        metadata.width = exifData.ImageWidth;
        metadata.height = exifData.ImageLength;
      }
    } catch (error) {
      this.logger?.debug(`Could not extract EXIF from ${filePath}:`, error.message);
    }

    // Fallback to file mtime if EXIF date not found
    if (!metadata.dateTaken) {
      try {
        const stats = fs.statSync(filePath);
        metadata.dateTaken = stats.mtime.toISOString();
      } catch (error) {
        this.logger?.warn(`Could not get file mtime for ${filePath}`);
        metadata.dateTaken = new Date().toISOString();
      }
    }

    return metadata;
  }

  /**
   * Parse EXIF data from photo
   * @param {Buffer} data - Photo file data
   * @returns {Object} EXIF data
   */
  parseExif(data) {
    try {
      const exifObj = piexif.load(data.toString('binary'));

      const result = {};

      // Extract common EXIF tags
      if (exifObj.Exif) {
        const dateTime = exifObj.Exif[piexif.ExifIFD.DateTimeOriginal];
        if (dateTime) {
          result.DateTime = dateTime.map((c) => String.fromCharCode(c)).join('');
        }

        const imageWidth = exifObj['0th'][piexif.ImageIFD.ImageWidth];
        const imageLength = exifObj['0th'][piexif.ImageIFD.ImageLength];
        if (imageWidth) result.ImageWidth = imageWidth;
        if (imageLength) result.ImageLength = imageLength;
      } else if (exifObj['0th']) {
        const imageWidth = exifObj['0th'][piexif.ImageIFD.ImageWidth];
        const imageLength = exifObj['0th'][piexif.ImageIFD.ImageLength];
        if (imageWidth) result.ImageWidth = imageWidth;
        if (imageLength) result.ImageLength = imageLength;
      }

      return result;
    } catch (error) {
      // Not all files have valid EXIF data
      return {};
    }
  }

  /**
   * Normalize EXIF date string to ISO format
   * @param {string} exifDate - EXIF date string (e.g., "2025:01:15 10:30:45")
   * @returns {string} ISO date string
   */
  normalizeDate(exifDate) {
    try {
      // EXIF format: "YYYY:MM:DD HH:MM:SS"
      const match = exifDate.match(/(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
      if (match) {
        return new Date(
          parseInt(match[1]),
          parseInt(match[2]) - 1,
          parseInt(match[3]),
          parseInt(match[4]),
          parseInt(match[5]),
          parseInt(match[6])
        ).toISOString();
      }
    } catch (error) {
      // Continue to fallback
    }

    return new Date().toISOString();
  }

  /**
   * Calculate SHA-256 checksum of file
   * @param {string} filePath - Path to file
   * @returns {string} Hex-encoded checksum
   */
  calculateChecksum(filePath) {
    const hash = crypto.createHash('sha256');
    const data = fs.readFileSync(filePath);
    hash.update(data);
    return hash.digest('hex');
  }
}

module.exports = PhotoImporter;
