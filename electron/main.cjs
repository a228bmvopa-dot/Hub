const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const SERVER_PORT = Number(process.env.PORT || 3000);
const SERVER_URL = `http://127.0.0.1:${SERVER_PORT}`;
let serverProcess = null;
const miniWindows = new Map();

function waitForServer(url, timeoutMs = 15000) {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const attempt = () => {
      const req = http.get(`${url}/api/hub/state`, (res) => {
        res.resume();
        resolve(res.statusCode && res.statusCode < 500);
      });
      req.on('error', () => {
        if (Date.now() - startedAt > timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(attempt, 200);
      });
      req.setTimeout(1000, () => {
        req.destroy();
      });
    };
    attempt();
  });
}

function startEmbeddedBackend() {
  const serverEntry = path.join(__dirname, '..', 'dist-server', 'server.mjs');
  if (!fs.existsSync(serverEntry)) {
    return Promise.resolve(false);
  }

  const distDir = path.join(__dirname, '..', 'dist');
  const dataDir = app.getPath('userData');
  fs.mkdirSync(dataDir, { recursive: true });

  serverProcess = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      PORT: String(SERVER_PORT),
      SERVERFORGE_DATA_DIR: dataDir,
      SERVERFORGE_DIST_DIR: distDir,
    },
    stdio: 'ignore',
    windowsHide: true,
  });

  serverProcess.on('exit', () => {
    serverProcess = null;
  });

  return waitForServer(SERVER_URL);
}

function stopEmbeddedBackend() {
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill('SIGTERM');
    } catch {
      // ignore
    }
    serverProcess = null;
  }
}

function openServerMiniWindow(serverId) {
  const safeId = String(serverId || '').trim();
  if (!safeId) return false;

  const existing = miniWindows.get(safeId);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore();
    existing.focus();
    return true;
  }

  const baseUrl = process.env.VITE_DEV_SERVER_URL || SERVER_URL;
  const targetUrl = `${baseUrl.replace(/\/$/, '')}/?mini=${encodeURIComponent(safeId)}`;

  const mini = new BrowserWindow({
    width: 920,
    height: 640,
    minWidth: 680,
    minHeight: 480,
    backgroundColor: '#16181c',
    title: 'SaturnHub — Отдельное окно сервера',
    autoHideMenuBar: true,
    alwaysOnTop: false,
    movable: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  miniWindows.set(safeId, mini);
  mini.on('closed', () => {
    if (miniWindows.get(safeId) === mini) {
      miniWindows.delete(safeId);
    }
  });
  mini.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mini.loadURL(targetUrl);
  return true;
}

ipcMain.handle('open-server-mini-window', (_event, serverId) => {
  return openServerMiniWindow(serverId);
});

async function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#16181c',
    title: 'SaturnHub',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const backendReady = await startEmbeddedBackend();
    if (backendReady) {
      win.loadURL(SERVER_URL);
    } else {
      win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    }
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.origin === SERVER_URL && parsed.searchParams.has('mini')) {
        openServerMiniWindow(parsed.searchParams.get('mini'));
        return { action: 'deny' };
      }
    } catch {
      // ignore invalid URL
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  void createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('before-quit', () => {
  for (const mini of miniWindows.values()) {
    if (!mini.isDestroyed()) mini.destroy();
  }
  miniWindows.clear();
  stopEmbeddedBackend();
});

app.on('window-all-closed', () => {
  stopEmbeddedBackend();
  if (process.platform !== 'darwin') app.quit();
});

