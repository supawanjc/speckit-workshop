/**
 * Preload script - runs in a privileged context
 * Exposes safe IPC interface to renderer
 */

const { contextBridge, ipcRenderer } = require('electron');

// Define the API exposed to the renderer
const photoAlbumAPI = {
  // Album operations
  getAlbums: () => ipcRenderer.invoke('get-albums'),
  getAlbumPhotos: (payload) => ipcRenderer.invoke('get-album-photos', payload),
  reorderAlbums: (payload) => ipcRenderer.invoke('reorder-albums', payload),
  deleteAlbum: (payload) => ipcRenderer.invoke('delete-album', payload),
  syncAlbums: (payload) => ipcRenderer.invoke('sync-albums', payload),

  // Photo operations
  importPhotos: (payload) => ipcRenderer.invoke('import-photos', payload),
  getThumbnail: (payload) => ipcRenderer.invoke('get-thumbnail', payload),

  // Event listeners
  onImportProgress: (callback) => {
    ipcRenderer.on('import-progress', (_, data) => callback(data));
  },
  onAlbumsReordered: (callback) => {
    ipcRenderer.on('albums-reordered', (_, data) => callback(data));
  },
  onAlbumDeleted: (callback) => {
    ipcRenderer.on('album-deleted', (_, data) => callback(data));
  },

  // Utility
  getAppVersion: () => ipcRenderer.invoke('app-version'),
};

// Expose the API to the renderer
contextBridge.exposeInMainWorld('photoAlbumAPI', photoAlbumAPI);
