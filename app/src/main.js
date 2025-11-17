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

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  loadAlbums();
});

function setupEventListeners() {
  btnImport.addEventListener('click', handleImport);
  btnBack.addEventListener('click', handleBackToAlbums);
}

async function loadAlbums() {
  try {
    updateStatus('Loading albums...');
    const albums = await window.photoAlbumAPI.getAlbums();
    renderAlbumsList(albums);
    updateStatus('Ready');
  } catch (error) {
    console.error('Error loading albums:', error);
    updateStatus(`Error: ${error.message}`);
    showError('Failed to load albums');
  }
}

function renderAlbumsList(albums) {
  albumsList.innerHTML = '';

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

  albums.forEach((album) => {
    const card = createAlbumCard(album);
    albumsList.appendChild(card);
  });
}

function createAlbumCard(album) {
  const card = document.createElement('div');
  card.className = 'album-card';
  card.draggable = true;

  const imageUrl = album.preview_photo_id
    ? `photo://thumbnail?photoId=${album.preview_photo_id}&size=250`
    : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"%3E%3Cpath fill="%23999" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/%3E%3C/svg%3E';

  card.innerHTML = `
    <div class="album-card-image">
      <img src="${imageUrl}" alt="${album.name}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22%3E%3Cpath fill=%22%23999%22 d=%22M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z%22/%3E%3C/svg%3E'" />
    </div>
    <div class="album-card-info">
      <div class="album-card-title">${escapeHtml(album.name)}</div>
      <div class="album-card-meta">${album.photo_count} photo${album.photo_count !== 1 ? 's' : ''}</div>
      ${album.start_date ? `<div class="album-card-meta">${formatDateRange(album.start_date, album.end_date)}</div>` : ''}
    </div>
  `;

  card.addEventListener('click', () => openAlbum(album.id, album.name));
  card.addEventListener('dragstart', (e) => handleAlbumDragStart(e, album.id));
  card.addEventListener('dragover', handleDragOver);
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
    renderPhotosGrid(photos);

    albumsSection.style.display = 'none';
    albumDetailSection.classList.remove('hidden');
    updateStatus('Ready');
  } catch (error) {
    console.error('Error opening album:', error);
    updateStatus(`Error: ${error.message}`);
    showError('Failed to load album photos');
  }
}

function renderPhotosGrid(photos) {
  photosGrid.innerHTML = '';

  if (photos.length === 0) {
    photosGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">📷</div>
        <div class="empty-state-text">No photos in this album</div>
      </div>
    `;
    return;
  }

  photos.forEach((photo) => {
    const item = createPhotoItem(photo);
    photosGrid.appendChild(item);
  });
}

function createPhotoItem(photo) {
  const item = document.createElement('div');
  item.className = 'photo-item';

  const thumbnailUrl = photo.thumbnail_path
    ? `file://${photo.thumbnail_path}`
    : `photo://thumbnail?photoId=${photo.id}&size=150`;

  item.innerHTML = `
    <img src="${thumbnailUrl}" alt="Photo" loading="lazy" />
  `;

  return item;
}

function handleAlbumDragStart(e, albumId) {
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('application/x-album-id', albumId);
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

async function handleAlbumDrop(e, targetAlbumId) {
  e.preventDefault();
  const draggedAlbumId = e.dataTransfer.getData('application/x-album-id');

  if (draggedAlbumId && draggedAlbumId !== targetAlbumId) {
    console.log(`Reorder album ${draggedAlbumId} before ${targetAlbumId}`);
    // Reorder will be implemented in T013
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
