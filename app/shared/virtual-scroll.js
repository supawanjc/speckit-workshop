/**
 * Virtual scroll manager for large photo grids
 * Uses Intersection Observer for lazy loading
 * Tracks scroll performance metrics
 */

class VirtualScrollManager {
  constructor(containerSelector, options = {}) {
    this.container = document.querySelector(containerSelector);
    this.itemHeight = options.itemHeight || 150;
    this.itemWidth = options.itemWidth || 150;
    this.gap = options.gap || 16;
    this.bufferSize = options.bufferSize || 3; // Items to keep rendered outside viewport
    this.targetFPS = options.targetFPS || 60;
    this.frameTimeMs = 1000 / this.targetFPS;

    this.items = [];
    this.visibleRange = { start: 0, end: 0 };
    this.renderedElements = new Map();

    this.metrics = {
      frameCount: 0,
      totalFrameTime: 0,
      slowFrames: 0, // Frames exceeding target frame time
      itemsRendered: 0,
      scrollEvents: 0,
      averageFPS: 0,
    };

    this.scrollObserver = null;
    this.resizeObserver = null;
    this.lastFrameTime = performance.now();
    this.setupObservers();
  }

  /**
   * Setup Intersection Observer for lazy loading
   */
  setupObservers() {
    // Intersection Observer for lazy loading images
    this.scrollObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            this.loadImage(entry.target);
          } else {
            this.unloadImage(entry.target);
          }
        });
      },
      {
        root: this.container,
        rootMargin: '50px',
        threshold: 0.1,
      }
    );

    // Resize Observer to recalculate layout
    this.resizeObserver = new ResizeObserver(() => {
      this.recalculateLayout();
    });
    this.resizeObserver.observe(this.container);
  }

  /**
   * Calculate visible range based on scroll position
   */
  calculateVisibleRange() {
    if (!this.container) return;

    const scrollTop = this.container.scrollTop;
    const clientHeight = this.container.clientHeight;
    const clientWidth = this.container.clientWidth;

    // Calculate grid columns
    const itemWidthWithGap = this.itemWidth + this.gap;
    const cols = Math.floor((clientWidth + this.gap) / itemWidthWithGap) || 1;

    // Calculate which rows are visible
    const rowHeight = this.itemHeight + this.gap;
    const startRow = Math.floor(scrollTop / rowHeight);
    const endRow = Math.ceil((scrollTop + clientHeight) / rowHeight);

    // Convert to item indices with buffer
    const start = Math.max(0, (startRow - this.bufferSize) * cols);
    const end = Math.min(this.items.length, (endRow + this.bufferSize) * cols);

    return { start, end };
  }

  /**
   * Recalculate grid layout
   */
  recalculateLayout() {
    const newRange = this.calculateVisibleRange();
    if (
      newRange.start !== this.visibleRange.start ||
      newRange.end !== this.visibleRange.end
    ) {
      this.visibleRange = newRange;
      this.renderVisibleItems();
    }
  }

  /**
   * Set items to render
   */
  setItems(items) {
    this.items = items;
    this.visibleRange = { start: 0, end: 0 };
    this.container.innerHTML = '';
    this.renderedElements.clear();
    this.renderVisibleItems();
  }

  /**
   * Render only visible items
   */
  renderVisibleItems() {
    const startTime = performance.now();

    // Remove items outside visible range
    for (const [index, element] of this.renderedElements.entries()) {
      if (index < this.visibleRange.start || index >= this.visibleRange.end) {
        element.remove();
        this.renderedElements.delete(index);
        this.scrollObserver.unobserve(element);
      }
    }

    // Add items in visible range
    for (let i = this.visibleRange.start; i < this.visibleRange.end; i++) {
      if (!this.renderedElements.has(i)) {
        const element = this.createItemElement(i, this.items[i]);
        this.container.appendChild(element);
        this.renderedElements.set(i, element);
        this.scrollObserver.observe(element);
      }
    }

    // Track metrics
    const frameTime = performance.now() - startTime;
    this.trackFramePerformance(frameTime);
    this.metrics.itemsRendered = this.renderedElements.size;
  }

  /**
   * Create item element (to be overridden)
   */
  createItemElement(index, item) {
    const div = document.createElement('div');
    div.className = 'virtual-item';
    div.dataset.index = index;
    div.style.cssText = `
      width: ${this.itemWidth}px;
      height: ${this.itemHeight}px;
      background: #f0f0f0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    div.textContent = `Item ${index}`;
    return div;
  }

  /**
   * Load image in visible item
   */
  loadImage(element) {
    const img = element.querySelector('img[data-src]');
    if (img) {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    }
  }

  /**
   * Unload image outside viewport
   */
  unloadImage(element) {
    const img = element.querySelector('img');
    if (img && img.src) {
      img.dataset.src = img.src;
      img.src = '';
    }
  }

  /**
   * Track frame performance
   */
  trackFramePerformance(frameTime) {
    this.metrics.frameCount++;
    this.metrics.totalFrameTime += frameTime;

    if (frameTime > this.frameTimeMs) {
      this.metrics.slowFrames++;
    }

    // Update average FPS every 60 frames
    if (this.metrics.frameCount % 60 === 0) {
      const avgFrameTime = this.metrics.totalFrameTime / this.metrics.frameCount;
      this.metrics.averageFPS = Math.round(1000 / avgFrameTime);
    }
  }

  /**
   * Handle scroll event with performance tracking
   */
  onScroll() {
    const now = performance.now();
    const timeSinceLastFrame = now - this.lastFrameTime;

    if (timeSinceLastFrame >= this.frameTimeMs) {
      this.metrics.scrollEvents++;
      this.recalculateLayout();
      this.lastFrameTime = now;
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    const slowFramePercent = this.metrics.frameCount > 0
      ? (this.metrics.slowFrames / this.metrics.frameCount * 100).toFixed(1)
      : 0;

    return {
      ...this.metrics,
      slowFramePercent: `${slowFramePercent}%`,
      averageFPS: this.metrics.averageFPS || 0,
      targetFPS: this.targetFPS,
      memoryUsageMB: (performance.memory?.usedJSHeapSize / 1024 / 1024).toFixed(2) || 'N/A',
    };
  }

  /**
   * Cleanup observers
   */
  destroy() {
    if (this.scrollObserver) {
      this.scrollObserver.disconnect();
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    this.renderedElements.clear();
  }
}

module.exports = VirtualScrollManager;
