/**
 * Renderer process main entry point
 * Handles UI initialization and IPC communication with main process
 */

// Check if window.photoAlbumAPI is available (set by preload script)
if (!window.photoAlbumAPI) {
  console.error('IPC API not available. Make sure preload script is loaded.');
}

// UI Elements
const albumsSection = document.getElementById('albums-section');
const albumDetailSection = document.getElementById('album-detail');
const albumsList = document.getElementById('albums-list');
const photosGrid = document.getElementById('photos-grid');
const btnImport = document.getElementById('btn-import');
const btnBack = document.getElementById('btn-back');
const statusText = document.getElementById('status-text');
const detailTitle = document.getElementById('detail-title');

// State
let currentAlbumId = null;
let allAlbums = [];
let draggedAlbumId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  loadAlbums();
});

function setupEventListeners() {
  btnImport.addEventListener('click', handleImport);
  btnBack.addEventListener('click', handleBackToAlbums);

  // Listen for album reorder events from main process
  if (window.photoAlbumAPI.onAlbumsReordered) {
    window.photoAlbumAPI.onAlbumsReordered((data) => {
      console.log('Albums reordered:', data);
      loadAlbums();
    });
  }
}

async function loadAlbums() {
  try {
    updateStatus('Loading albums...');
    allAlbums = await window.photoAlbumAPI.getAlbums();

    // Group albums by date range if needed
    const groupedAlbums = groupAlbumsByDateRange(allAlbums);
    renderAlbumsList(groupedAlbums);
    updateStatus('Ready');
  } catch (error) {
    console.error('Error loading albums:', error);
    updateStatus(`Error: ${error.message}`);
    showError('Failed to load albums');
  }
}

function groupAlbumsByDateRange(albums) {
  const groups = {};

  albums.forEach((album) => {
    if (!album.start_date) return;

    const startDate = new Date(album.start_date);
    const year = startDate.getFullYear().toString();

    if (!groups[year]) {
      groups[year] = [];
    }

    groups[year].push(album);
  });

  return groups;
}

function renderAlbumsList(groupedAlbums) {
  albumsList.innerHTML = '';

  const albums = Object.values(groupedAlbums).flat();

  if (albums.length === 0) {
    albumsList.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">📁</div>
        <div class="empty-state-text">No albums yet</div>
        <div style="font-size: 12px; color: var(--color-text-secondary);">
          Click "Import Photos" to create albums from your photos.
        </div>
      </div>
    `;
    return;
  }

  // Render groups with headers
  for (const [year, yearAlbums] of Object.entries(groupedAlbums)) {
    if (yearAlbums.length === 0) continue;

    // Create year header
    const header = document.createElement('div');
    header.className = 'album-group-header';
    header.textContent = year;
    albumsList.appendChild(header);

    // Create container for year's albums
    const container = document.createElement('div');
    container.className = 'album-group-container';

    // Render album cards for this year
    yearAlbums.forEach((album) => {
      const card = createAlbumCard(album);
      container.appendChild(card);
    });

    albumsList.appendChild(container);
  }
}

function createAlbumCard(album) {
  const card = document.createElement('div');
  card.className = 'album-card';
  card.draggable = true;
  card.dataset.albumId = album.id;

  const imageUrl = album.preview_photo_id
    ? `photo://thumbnail?photoId=${album.preview_photo_id}&size=250`
    : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"%3E%3Cpath fill="%23999" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/%3E%3C/svg%3E';

  const dateRange = formatDateRange(album.start_date, album.end_date);

  card.innerHTML = `
    <div class="album-card-image">
      <img 
        src="${imageUrl}" 
        alt="${escapeHtml(album.name)}" 
        onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22%3E%3Cpath fill=%22%23999%22 d=%22M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z%22/%3E%3C/svg%3E'" 
      />
    </div>
    <div class="album-card-info">
      <div class="album-card-title">${escapeHtml(album.name)}</div>
      <div class="album-card-meta">${album.photo_count} photo${album.photo_count !== 1 ? 's' : ''}</div>
      ${dateRange ? `<div class="album-card-meta">${dateRange}</div>` : ''}
    </div>
  `;

  card.addEventListener('click', () => openAlbum(album.id, album.name));
  card.addEventListener('dragstart', (e) => handleAlbumDragStart(e, album.id));
  card.addEventListener('dragover', handleDragOver);
  card.addEventListener('dragend', (e) => handleAlbumDragEnd(e));
  card.addEventListener('drop', (e) => handleAlbumDrop(e, album.id));

  return card;
}

async function openAlbum(albumId, albumName) {
  try {
    currentAlbumId = albumId;
    updateStatus(`Loading ${albumName}...`);

    const photos = await window.photoAlbumAPI.getAlbumPhotos({
      album_id: albumId,
      limit: 500,
      offset: 0,
    });

    detailTitle.textContent = albumName;
    renderPhotosGrid(photos, albumId);

    albumsSection.style.display = 'none';
    albumDetailSection.classList.remove('hidden');

    // Setup lazy loading for photos
    const photoImages = photosGrid.querySelectorAll('.photo-item img');
    setupPhotoLazyLoading(photosGrid, photoImages);

    updateStatus('Ready');
  } catch (error) {
    console.error('Error opening album:', error);
    updateStatus(`Error: ${error.message}`);
    showError('Failed to load album photos');
  }
}

function setupPhotoLazyLoading(container, imageElements) {
  const observerOptions = {
    root: container,
    rootMargin: '50px',
    threshold: 0,
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const img = entry.target;
        const src = img.dataset.src;
        if (src && !img.src) {
          img.src = src;
          observer.unobserve(img);
        }
      }
    });
  }, observerOptions);

  imageElements.forEach((img) => observer.observe(img));
}

function renderPhotosGrid(photos, albumId) {
  photosGrid.innerHTML = '';
  photosGrid.dataset.albumId = albumId;

  if (photos.length === 0) {
    photosGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">📷</div>
        <div class="empty-state-text">No photos in this album</div>
      </div>
    `;
    return;
  }

  photos.forEach((photo, index) => {
    const item = createPhotoItem(photo, photos, index);
    photosGrid.appendChild(item);
  });
}

function createPhotoItem(photo, allPhotos, index) {
  const item = document.createElement('div');
  item.className = 'photo-item';
  item.dataset.photoId = photo.id;

  const thumbnailUrl = photo.thumbnail_path
    ? `file://${photo.thumbnail_path}`
    : `photo://thumbnail?photoId=${photo.id}&size=150`;

  item.innerHTML = `
    <img 
      data-src="${thumbnailUrl}"
      alt="Photo ${index + 1}"
      loading="lazy"
    />
  `;

  item.addEventListener('click', () => openPhotoLightbox(photo, allPhotos));

  return item;
}

function openPhotoLightbox(photo, allPhotos) {
  const lightbox = createLightboxElement(photo, allPhotos);
  document.body.appendChild(lightbox);
}

function createLightboxElement(photo, allPhotos) {
  const lightbox = document.createElement('div');
  lightbox.className = 'lightbox';

  const currentIndex = allPhotos.findIndex((p) => p.id === photo.id);
  const hasPrevious = currentIndex > 0;
  const hasNext = currentIndex < allPhotos.length - 1;

  const photoDate = photo.date_taken
    ? new Date(photo.date_taken).toLocaleString()
    : 'Unknown date';
  const dimensions = photo.width && photo.height ? `${photo.width} × ${photo.height}` : '';

  lightbox.innerHTML = `
    <div class="lightbox-overlay"></div>
    <div class="lightbox-container">
      <button class="lightbox-close" aria-label="Close">&times;</button>
      
      ${hasPrevious ? '<button class="lightbox-nav lightbox-prev" aria-label="Previous">&lsaquo;</button>' : ''}
      
      <div class="lightbox-content">
        <img 
          src="file://${photo.file_path}" 
          alt="${escapeHtml(photo.filename)}"
          class="lightbox-image"
        />
        <div class="lightbox-info">
          <p class="lightbox-filename">${escapeHtml(photo.filename)}</p>
          <p class="lightbox-date">${photoDate}</p>
          ${dimensions ? `<p class="lightbox-dimensions">${dimensions}</p>` : ''}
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
  const overlay = lightbox.querySelector('.lightbox-overlay');
  const prevBtn = lightbox.querySelector('.lightbox-prev');
  const nextBtn = lightbox.querySelector('.lightbox-next');

  const closeHandler = () => lightbox.remove();
  closeBtn?.addEventListener('click', closeHandler);
  overlay?.addEventListener('click', closeHandler);

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const prevPhoto = allPhotos[currentIndex - 1];
      if (prevPhoto) {
        lightbox.replaceWith(createLightboxElement(prevPhoto, allPhotos));
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const nextPhoto = allPhotos[currentIndex + 1];
      if (nextPhoto) {
        lightbox.replaceWith(createLightboxElement(nextPhoto, allPhotos));
      }
    });
  }

  // Keyboard navigation
  const handleKeydown = (e) => {
    if (e.key === 'Escape') {
      closeHandler();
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

function handleAlbumDragStart(e, albumId) {
  draggedAlbumId = albumId;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('application/x-album-id', albumId);
  e.target.closest('.album-card').classList.add('dragging');
}

function handleAlbumDragEnd(e) {
  e.target.closest('.album-card').classList.remove('dragging');
  draggedAlbumId = null;
}

function handleDragOver(e) {
  if (e.dataTransfer.types.includes('application/x-album-id')) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }
}

async function handleAlbumDrop(e, targetAlbumId) {
  e.preventDefault();
  const draggedId = e.dataTransfer.getData('application/x-album-id');

  if (!draggedId || draggedId === targetAlbumId) {
    return;
  }

  try {
    // Calculate new order based on position
    const draggedCard = albumsList.querySelector(`[data-album-id="${draggedId}"]`);
    const targetCard = e.target.closest('[data-album-id]');

    if (!draggedCard || !targetCard) {
      return;
    }

    // Reorder locally for immediate visual feedback
    const draggedRect = draggedCard.getBoundingClientRect();
    const targetRect = targetCard.getBoundingClientRect();

    if (draggedRect.top < targetRect.top) {
      targetCard.parentNode.insertBefore(draggedCard, targetCard.nextSibling);
    } else {
      targetCard.parentNode.insertBefore(draggedCard, targetCard);
    }

    // Send reorder request to main process
    await window.photoAlbumAPI.reorderAlbums({
      album_orders: allAlbums.map((album, index) => ({
        id: album.id,
        rank: index,
      })),
    });

    updateStatus('Albums reordered');
  } catch (error) {
    console.error('Error reordering albums:', error);
    updateStatus(`Error: ${error.message}`);
    loadAlbums(); // Reload to reset state
  }
}

function handleBackToAlbums() {
  currentAlbumId = null;
  albumsSection.style.display = 'block';
  albumDetailSection.classList.add('hidden');
  loadAlbums();
}

async function handleImport() {
  try {
    btnImport.disabled = true;
    updateStatus('Importing photos...');

    // Import will be implemented in T010
    const result = await window.photoAlbumAPI.importPhotos({
      folders: [],
      recursive: true,
      extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    });

    console.log('Import result:', result);
    loadAlbums();
  } catch (error) {
    console.error('Error importing photos:', error);
    updateStatus(`Error: ${error.message}`);
    showError('Failed to import photos');
  } finally {
    btnImport.disabled = false;
  }
}

function updateStatus(message) {
  statusText.textContent = message;
}

function showError(message) {
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error';
  errorDiv.textContent = message;

  const app = document.getElementById('app');
  const header = app.querySelector('.app-header');
  header.parentNode.insertBefore(errorDiv, header.nextSibling);

  setTimeout(() => {
    errorDiv.remove();
  }, 5000);
}

function formatDateRange(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  return `${start.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })} – ${end.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}`;
}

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

// Log initialization
console.log('Renderer initialized');
