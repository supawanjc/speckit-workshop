/**
 * Thumbnail cache manager with worker queue
 * Handles generation, caching, and metrics collection
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const sharp = require('sharp');

class ThumbnailCache {
  constructor(cacheDir, options = {}) {
    this.cacheDir = cacheDir;
    this.maxWorkers = options.maxWorkers || 4;
    this.sizes = options.sizes || [150, 250, 500];
    this.compressionQuality = options.quality || 80;
    this.maxCacheSize = options.maxCacheSize || 500 * 1024 * 1024; // 500MB default

    this.queue = [];
    this.activeWorkers = 0;
    this.metrics = {
      generated: 0,
      cached: 0,
      failed: 0,
      totalGenerationTime: 0,
      totalCacheSize: 0,
      hits: 0,
      misses: 0,
    };

    this.ensureCacheDir();
  }

  /**
   * Ensure cache directory exists
   */
  ensureCacheDir() {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  /**
   * Get thumbnail path for a photo
   */
  getThumbnailPath(photoId, size) {
    const fileName = `${photoId}-${size}.webp`;
    return path.join(this.cacheDir, fileName);
  }

  /**
   * Calculate file checksum for cache validation
   */
  calculateChecksum(filePath) {
    try {
      const data = fs.readFileSync(filePath);
      return crypto.createHash('sha256').update(data).digest('hex');
    } catch (error) {
      console.error('Error calculating checksum:', error);
      return null;
    }
  }

  /**
   * Get thumbnail (from cache or generate)
   */
  async getThumbnail(photoId, photoPath, size = 250) {
    const cacheKey = `${photoId}-${size}`;
    const cachePath = this.getThumbnailPath(photoId, size);

    // Check if thumbnail exists in cache
    if (fs.existsSync(cachePath)) {
      this.metrics.hits++;
      this.metrics.cached++;
      return {
        path: cachePath,
        size,
        cached: true,
        width: null,
        height: null,
      };
    }

    // Cache miss - queue for generation
    this.metrics.misses++;
    return this.queueGeneration(photoId, photoPath, size);
  }

  /**
   * Queue thumbnail generation
   */
  queueGeneration(photoId, photoPath, size) {
    return new Promise((resolve, reject) => {
      const task = { photoId, photoPath, size, resolve, reject };
      this.queue.push(task);
      this.processQueue();
    });
  }

  /**
   * Process generation queue with worker pool
   */
  async processQueue() {
    while (this.queue.length > 0 && this.activeWorkers < this.maxWorkers) {
      this.activeWorkers++;
      const task = this.queue.shift();

      try {
        const result = await this.generateThumbnail(task.photoId, task.photoPath, task.size);
        task.resolve(result);
      } catch (error) {
        console.error('Thumbnail generation error:', error);
        this.metrics.failed++;
        task.reject(error);
      } finally {
        this.activeWorkers--;
        if (this.queue.length > 0) {
          this.processQueue();
        }
      }
    }
  }

  /**
   * Generate thumbnail from photo
   */
  async generateThumbnail(photoId, photoPath, size) {
    const startTime = performance.now();
    const cachePath = this.getThumbnailPath(photoId, size);

    try {
      // Read original image metadata
      const metadata = await sharp(photoPath).metadata();
      const { width: origWidth, height: origHeight } = metadata;

      // Generate thumbnail
      const thumbnail = sharp(photoPath)
        .resize(size, size, {
          fit: 'cover',
          withoutEnlargement: true,
        })
        .webp({ quality: this.compressionQuality });

      await thumbnail.toFile(cachePath);

      const generationTime = performance.now() - startTime;
      this.metrics.generated++;
      this.metrics.totalGenerationTime += generationTime;

      // Update cache size
      const stats = fs.statSync(cachePath);
      this.metrics.totalCacheSize += stats.size;

      // Evict old files if cache exceeds max size
      if (this.metrics.totalCacheSize > this.maxCacheSize) {
        this.evictOldest();
      }

      return {
        path: cachePath,
        size,
        cached: false,
        width: origWidth,
        height: origHeight,
        generationTimeMs: Math.round(generationTime),
      };
    } catch (error) {
      console.error(`Failed to generate thumbnail for ${photoId}:`, error);
      this.metrics.failed++;
      throw error;
    }
  }

  /**
   * Evict oldest thumbnails when cache exceeds max size
   */
  evictOldest() {
    const files = fs.readdirSync(this.cacheDir);
    if (files.length === 0) return;

    const fileStats = files.map((file) => {
      const fullPath = path.join(this.cacheDir, file);
      const stat = fs.statSync(fullPath);
      return { file, fullPath, mtime: stat.mtime.getTime(), size: stat.size };
    });

    // Sort by modification time (oldest first)
    fileStats.sort((a, b) => a.mtime - b.mtime);

    let freed = 0;
    const targetFree = this.maxCacheSize * 0.2; // Free 20% of max size

    for (const file of fileStats) {
      if (freed >= targetFree) break;
      try {
        fs.unlinkSync(file.fullPath);
        freed += file.size;
        this.metrics.totalCacheSize -= file.size;
      } catch (error) {
        console.error(`Failed to evict ${file.file}:`, error);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const hitRate = this.metrics.hits + this.metrics.misses > 0
      ? (this.metrics.hits / (this.metrics.hits + this.metrics.misses) * 100).toFixed(1)
      : 0;

    const avgGenerationTime = this.metrics.generated > 0
      ? (this.metrics.totalGenerationTime / this.metrics.generated).toFixed(0)
      : 0;

    return {
      ...this.metrics,
      hitRate: `${hitRate}%`,
      avgGenerationTimeMs: parseInt(avgGenerationTime),
      cacheSizeMB: (this.metrics.totalCacheSize / 1024 / 1024).toFixed(2),
      queueLength: this.queue.length,
      activeWorkers: this.activeWorkers,
    };
  }

  /**
   * Clear cache directory
   */
  clearCache() {
    try {
      const files = fs.readdirSync(this.cacheDir);
      for (const file of files) {
        fs.unlinkSync(path.join(this.cacheDir, file));
      }
      this.metrics = {
        generated: 0,
        cached: 0,
        failed: 0,
        totalGenerationTime: 0,
        totalCacheSize: 0,
        hits: 0,
        misses: 0,
      };
      return true;
    } catch (error) {
      console.error('Error clearing cache:', error);
      return false;
    }
  }

  /**
   * Wait for queue to empty
   */
  async waitForQueue() {
    return new Promise((resolve) => {
      const checkQueue = () => {
        if (this.queue.length === 0 && this.activeWorkers === 0) {
          resolve();
        } else {
          setTimeout(checkQueue, 100);
        }
      };
      checkQueue();
    });
  }
}

module.exports = ThumbnailCache;
