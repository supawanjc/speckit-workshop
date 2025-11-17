/**
 * Performance monitoring and metrics collection
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = {
      pageLoadTime: 0,
      albumLoadTime: 0,
      albumOpenTime: 0,
      photosScrollFPS: 0,
      thumbnailGenerationTime: 0,
      cacheHitRate: 0,
      memoryUsage: 0,
      networkRequests: [],
    };
    this.marks = new Map();
    this.measures = new Map();
  }

  /**
   * Start a performance mark
   */
  startMark(name) {
    const timestamp = performance.now();
    this.marks.set(name, timestamp);
    performance.mark(`${name}-start`);
  }

  /**
   * End a performance mark and create measure
   */
  endMark(name) {
    const startTime = this.marks.get(name);
    if (!startTime) {
      console.warn(`No start mark found for ${name}`);
      return 0;
    }

    const duration = performance.now() - startTime;
    performance.mark(`${name}-end`);
    performance.measure(name, `${name}-start`, `${name}-end`);

    this.measures.set(name, duration);
    this.marks.delete(name);

    return duration;
  }

  /**
   * Measure page load time
   */
  measurePageLoad() {
    if (performance.timing) {
      const pageLoadTime =
        performance.timing.loadEventEnd - performance.timing.navigationStart;
      this.metrics.pageLoadTime = pageLoadTime;
      return pageLoadTime;
    }
    return 0;
  }

  /**
   * Measure album load time
   */
  measureAlbumLoad(duration) {
    this.metrics.albumLoadTime = duration;
    this.logMetric('Album Load Time', `${duration.toFixed(0)}ms`);
  }

  /**
   * Measure album open time
   */
  measureAlbumOpen(duration) {
    this.metrics.albumOpenTime = duration;
    this.logMetric('Album Open Time', `${duration.toFixed(0)}ms`);
  }

  /**
   * Monitor scroll FPS
   */
  monitorScrollFPS(containerSelector) {
    const container = document.querySelector(containerSelector);
    if (!container) return;

    let lastTime = performance.now();
    let frameCount = 0;
    let fps = 60;

    const measureFPS = () => {
      frameCount++;
      const currentTime = performance.now();
      const elapsed = currentTime - lastTime;

      if (elapsed >= 1000) {
        fps = Math.round((frameCount * 1000) / elapsed);
        this.metrics.photosScrollFPS = fps;

        // Log if FPS drops below target
        if (fps < 50) {
          this.logMetric('Low FPS Warning', `FPS: ${fps} (target: 50+)`);
        }

        frameCount = 0;
        lastTime = currentTime;
      }

      requestAnimationFrame(measureFPS);
    };

    container.addEventListener(
      'scroll',
      () => {
        requestAnimationFrame(measureFPS);
      },
      { passive: true }
    );
  }

  /**
   * Measure thumbnail generation
   */
  measureThumbnailGeneration(duration) {
    this.metrics.thumbnailGenerationTime = duration;
    this.logMetric('Thumbnail Generation', `${duration.toFixed(0)}ms`);
  }

  /**
   * Track cache hit rate
   */
  trackCacheHitRate(hits, misses) {
    const total = hits + misses;
    if (total > 0) {
      const hitRate = (hits / total) * 100;
      this.metrics.cacheHitRate = hitRate;
      this.logMetric('Cache Hit Rate', `${hitRate.toFixed(1)}%`);
    }
  }

  /**
   * Monitor memory usage
   */
  monitorMemory() {
    if (performance.memory) {
      const usedMemory = performance.memory.usedJSHeapSize / 1024 / 1024;
      const totalMemory = performance.memory.totalJSHeapSize / 1024 / 1024;
      const limit = performance.memory.jsHeapSizeLimit / 1024 / 1024;

      this.metrics.memoryUsage = {
        used: usedMemory.toFixed(2),
        total: totalMemory.toFixed(2),
        limit: limit.toFixed(2),
      };

      // Warn if approaching limit
      const percentUsed = (usedMemory / limit) * 100;
      if (percentUsed > 80) {
        this.logMetric('High Memory Usage', `${percentUsed.toFixed(1)}% of limit`);
      }
    }
  }

  /**
   * Track network requests
   */
  trackNetworkRequest(url, method, status, duration) {
    this.metrics.networkRequests.push({
      url,
      method,
      status,
      duration,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Measure primary user journey
   */
  async measurePrimaryJourney() {
    const journey = {
      import: 0,
      viewAlbums: 0,
      openAlbum: 0,
      scrollPhotos: 0,
      totalTime: 0,
    };

    // This would be called from the UI
    const startTime = performance.now();

    // Each step would update journey times
    const totalTime = performance.now() - startTime;
    journey.totalTime = totalTime;

    this.logMetric('Primary Journey Complete', `${totalTime.toFixed(0)}ms`);
    return journey;
  }

  /**
   * Log metric
   */
  logMetric(name, value) {
    if (window.__DEBUG__) {
      console.log(`[METRIC] ${name}: ${value}`);
    }
  }

  /**
   * Get all metrics
   */
  getMetrics() {
    this.monitorMemory();
    return {
      ...this.metrics,
      measures: Object.fromEntries(this.measures),
    };
  }

  /**
   * Send metrics to analytics
   */
  sendMetrics(endpoint) {
    const metrics = this.getMetrics();
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metrics),
    }).catch((error) => {
      console.error('Failed to send metrics:', error);
    });
  }

  /**
   * Clear metrics
   */
  clear() {
    this.metrics = {
      pageLoadTime: 0,
      albumLoadTime: 0,
      albumOpenTime: 0,
      photosScrollFPS: 0,
      thumbnailGenerationTime: 0,
      cacheHitRate: 0,
      memoryUsage: 0,
      networkRequests: [],
    };
    this.marks.clear();
    this.measures.clear();
  }
}

module.exports = PerformanceMonitor;
