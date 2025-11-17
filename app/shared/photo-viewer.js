/**
 * Photo Viewer
 * Handles photo grid display, virtualization, and lightbox functionality
 */

class PhotoViewer {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
    this.currentAlbumId = null;
    this.currentPhoto = null;
    this.observerMap = new Map();
  }

  /**
   * Setup Intersection Observer for lazy loading
   * @param {Element} container - Container element for photos
   * @param {Array<Element>} photoElements - Array of photo image elements
   * @param {Function} onLoadCallback - Callback when photo comes into view
   */
  setupLazyLoading(container, photoElements, onLoadCallback) {
    // Unobserve previous elements
    this.observerMap.forEach((observer) => observer.disconnect());
    this.observerMap.clear();

    const observerOptions = {
      root: container,
      rootMargin: '50px',
      threshold: 0,
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && onLoadCallback) {
          onLoadCallback(entry.target);
        }
      });
    }, observerOptions);

    photoElements.forEach((element) => {
      observer.observe(element);
    });

    this.observerMap.set(container, observer);
  }

  /**
   * Calculate grid dimensions based on viewport and photo count
   * @param {number} photoCount - Number of photos
   * @param {number} viewportWidth - Viewport width in pixels
   * @returns {Object} Grid configuration
   */
  calculateGridLayout(photoCount, viewportWidth) {
    // Responsive grid: 1 column on mobile, 2 on tablet, 4+ on desktop
    let columns = 4;
    let itemSize = 150;

    if (viewportWidth < 640) {
      columns = 2;
      itemSize = Math.floor(viewportWidth / 2) - 16;
    } else if (viewportWidth < 1024) {
      columns = 3;
      itemSize = Math.floor(viewportWidth / 3) - 20;
    } else {
      columns = Math.floor((viewportWidth - 48) / (itemSize + 16));
    }

    return {
      columns: Math.max(1, columns),
      itemSize,
      totalItems: photoCount,
      totalRows: Math.ceil(photoCount / columns),
    };
  }

  /**
   * Create lightbox viewer for full-size photo
   * @param {Object} photo - Photo object
   * @param {Array<Object>} allPhotos - All photos in album
   * @returns {Element} Lightbox element
   */
  createLightbox(photo, allPhotos) {
    const lightbox = document.createElement('div');
    lightbox.className = 'lightbox';

    const currentIndex = allPhotos.findIndex((p) => p.id === photo.id);
    const hasPrevious = currentIndex > 0;
    const hasNext = currentIndex < allPhotos.length - 1;

    lightbox.innerHTML = `
      <div class="lightbox-overlay"></div>
      <div class="lightbox-container">
        <button class="lightbox-close" aria-label="Close">&times;</button>
        
        ${hasPrevious ? '<button class="lightbox-nav lightbox-prev" aria-label="Previous">&lsaquo;</button>' : ''}
        
        <div class="lightbox-content">
          <img 
            src="file://${photo.file_path}" 
            alt="${photo.filename}"
            class="lightbox-image"
          />
          <div class="lightbox-info">
            <p class="lightbox-filename">${escapeHtml(photo.filename)}</p>
            ${photo.date_taken ? `<p class="lightbox-date">${new Date(photo.date_taken).toLocaleString()}</p>` : ''}
            ${photo.width && photo.height ? `<p class="lightbox-dimensions">${photo.width} × ${photo.height}</p>` : ''}
          </div>
        </div>
        
        ${hasNext ? '<button class="lightbox-nav lightbox-next" aria-label="Next">&rsaquo;</button>' : ''}
        
        <div class="lightbox-counter">
          <span>${currentIndex + 1}</span> / <span>${allPhotos.length}</span>
        </div>
      </div>
    `;

    // Setup navigation
    const closeBtn = lightbox.querySelector('.lightbox-close');
    const prevBtn = lightbox.querySelector('.lightbox-prev');
    const nextBtn = lightbox.querySelector('.lightbox-next');

    closeBtn?.addEventListener('click', () => lightbox.remove());
    lightbox.querySelector('.lightbox-overlay')?.addEventListener('click', () => lightbox.remove());

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const prevPhoto = allPhotos[currentIndex - 1];
        if (prevPhoto) {
          lightbox.replaceWith(this.createLightbox(prevPhoto, allPhotos));
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const nextPhoto = allPhotos[currentIndex + 1];
        if (nextPhoto) {
          lightbox.replaceWith(this.createLightbox(nextPhoto, allPhotos));
        }
      });
    }

    // Keyboard navigation
    const handleKeydown = (e) => {
      if (e.key === 'Escape') {
        lightbox.remove();
        document.removeEventListener('keydown', handleKeydown);
      } else if (e.key === 'ArrowLeft' && hasPrevious) {
        prevBtn?.click();
      } else if (e.key === 'ArrowRight' && hasNext) {
        nextBtn?.click();
      }
    };

    document.addEventListener('keydown', handleKeydown);

    return lightbox;
  }

  /**
   * Cleanup lazy loading observers
   */
  cleanup() {
    this.observerMap.forEach((observer) => observer.disconnect());
    this.observerMap.clear();
  }
}

/**
 * Utility function to escape HTML
 */
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

module.exports = PhotoViewer;
