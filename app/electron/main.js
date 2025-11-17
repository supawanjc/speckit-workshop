/**
 * Electron main process
 * Manages app lifecycle, window creation, and IPC communication
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development';

let mainWindow;

// Create the browser window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, '../assets/icon.png'),
  });

  const startUrl = isDev
    ? 'http://localhost:5173/src/index.html'
    : `file://${path.join(__dirname, '../dist/renderer/index.html')}`;

  mainWindow.loadURL(startUrl);

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  setupIPC();
}

// App lifecycle
app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers - Album operations
ipcMain.handle('get-albums', async (_event) => {
  try {
    console.log('IPC: get-albums');
    // Database query will be implemented in T011
    // For now, return empty array
    return [];
  } catch (error) {
    console.error('Error in get-albums:', error);
    throw {
      code: 'DB_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

ipcMain.handle('get-album-photos', async (_event, payload) => {
  try {
    console.log('IPC: get-album-photos', payload);
    // Database query will be implemented in T012
    return [];
  } catch (error) {
    console.error('Error in get-album-photos:', error);
    throw {
      code: 'DB_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

ipcMain.handle('reorder-albums', async (_event, payload) => {
  try {
    console.log('IPC: reorder-albums', payload);
    // Reorder logic will be implemented in T013
    return { success: true, updated_count: 0 };
  } catch (error) {
    console.error('Error in reorder-albums:', error);
    throw {
      code: 'DB_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

ipcMain.handle('delete-album', async (_event, payload) => {
  try {
    console.log('IPC: delete-album', payload);
    // Delete logic will be implemented in Phase 1
    return { success: true, deleted_count: 0 };
  } catch (error) {
    console.error('Error in delete-album:', error);
    throw {
      code: 'DB_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

ipcMain.handle('sync-albums', async (_event, payload) => {
  try {
    console.log('IPC: sync-albums', payload);
    // Sync logic will be implemented in Phase 1
    return { added_count: 0, removed_count: 0, updated_count: 0 };
  } catch (error) {
    console.error('Error in sync-albums:', error);
    throw {
      code: 'DB_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

// IPC Handlers - Photo operations
ipcMain.handle('import-photos', async (_event, payload) => {
  try {
    console.log('IPC: import-photos', payload);
    // Import logic will be implemented in T010
    mainWindow.webContents.send('import-progress', {
      current: 0,
      total: 0,
      status: 'starting',
    });
    return {
      imported_count: 0,
      album_count: 0,
      errors: [],
      import_time_ms: 0,
    };
  } catch (error) {
    console.error('Error in import-photos:', error);
    throw {
      code: 'IMPORT_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

ipcMain.handle('get-thumbnail', async (_event, payload) => {
  try {
    console.log('IPC: get-thumbnail', payload);
    // Thumbnail logic will be implemented in T020
    return {
      url: '',
      width: 0,
      height: 0,
    };
  } catch (error) {
    console.error('Error in get-thumbnail:', error);
    throw {
      code: 'THUMBNAIL_ERROR',
      message: error.message,
      details: error.stack,
    };
  }
});

// IPC Handlers - Utility
ipcMain.handle('app-version', async (_event) => {
  return {
    app: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
  };
});

function setupIPC() {
  // IPC handlers are registered above
  console.log('IPC setup complete');
}

console.log('Electron main process initialized');
