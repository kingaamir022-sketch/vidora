'use strict';
// Vidora desktop shell — Electron main process (v1.0.13).
//
// The app is a static Vite build (dist/). The main process serves dist/
// over a tiny localhost HTTP server (127.0.0.1 only, dynamic port) so the
// app runs exactly as it does in the browser: absolute asset paths,
// fetch() and media all work, which file:// loading would break. There is
// no remote server and no network access — the port is picked at startup
// and never exposed outside this computer.
//
// v1.0.13 (BUG-CF-076): in-app auto-update via electron-updater (GitHub
// provider, kingaamir022-sketch/vidora). The feed comes from the GitHub
// Releases that the build workflow publishes (build.publish in
// package.json, --publish always). The updater only runs in the packaged
// app — in dev (electron .) there is no app-update.yml, so every check
// is skipped or answered honestly as an error. A quiet check runs once
// shortly after startup and only notifies the renderer when an update
// actually exists; the user drives the rest from Help Center → Updates
// (check → download with progress → restart to install).
const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.cube': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

function serveFile(filePath, res) {
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(filePath).pipe(res);
}

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === '/') pathname = '/index.html';
        // Block path traversal: the resolved file must stay under dist/.
        const filePath = path.join(DIST_DIR, pathname);
        if (!filePath.startsWith(DIST_DIR)) {
          res.writeHead(403);
          res.end();
          return;
        }
        fs.stat(filePath, (err, stats) => {
          if (err || !stats.isFile()) {
            // Single-page app: unknown paths serve the app shell.
            serveFile(INDEX_FILE, res);
            return;
          }
          serveFile(filePath, res);
        });
      } catch {
        res.writeHead(500);
        res.end();
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function createWindow(url) {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Vidora',
    backgroundColor: '#0b0b12',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadURL(url);
  return win;
}

// v1.0.13 (BUG-CF-076): auto-update wiring. The renderer reaches the
// updater only through the narrow preload bridge (vidora:update-*);
// nothing else in the page can touch it. autoDownload stays false —
// the user starts the download from Updates (Update Now), so no big
// download ever starts behind her back.
let mainWin = null;
let startupCheckDone = false;

function sendUpdateEvent(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('vidora:update-event', payload);
}

function setupUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdateEvent({ type: 'checking' }));
  autoUpdater.on('update-available', (info) => sendUpdateEvent({ type: 'available', version: info.version }));
  autoUpdater.on('update-not-available', (info) => sendUpdateEvent({ type: 'not-available', version: info.version }));
  autoUpdater.on('download-progress', (progress) => sendUpdateEvent({ type: 'progress', percent: Math.round(progress.percent) }));
  autoUpdater.on('update-downloaded', (info) => sendUpdateEvent({ type: 'downloaded', version: info.version }));
  autoUpdater.on('error', (err) => sendUpdateEvent({ type: 'error', message: String((err && err.message) || err) }));

  ipcMain.handle('vidora:get-version', () => app.getVersion());

  ipcMain.handle('vidora:update-check', async () => {
    if (!app.isPackaged) return { status: 'error', message: 'Updates are only available in the installed app.' };
    try {
      const result = await autoUpdater.checkForUpdates();
      const info = result ? result.updateInfo : null;
      if (info && info.version && info.version !== app.getVersion()) return { status: 'available', version: info.version };
      return { status: 'up-to-date', version: info ? info.version : app.getVersion() };
    } catch (err) {
      return { status: 'error', message: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('vidora:update-download', async () => {
    await autoUpdater.downloadUpdate();
    return true;
  });

  ipcMain.handle('vidora:update-install', () => {
    autoUpdater.quitAndInstall(false, true);
    return true;
  });
}

app.whenReady().then(async () => {
  // CapCut-desktop feel: no browser menu bar — Vidora has its own top bar.
  Menu.setApplicationMenu(null);
  setupUpdater();
  if (!fs.existsSync(INDEX_FILE)) {
    dialog.showErrorBox(
      'Vidora is not built yet',
      'The app files (dist/index.html) are missing. Run "npm run dist:win" to build the desktop app first.',
    );
    app.quit();
    return;
  }
  const { server, port } = await startServer();
  const url = `http://127.0.0.1:${port}/`;
  const win = createWindow(url);
  mainWin = win;
  win.on('closed', () => {
    mainWin = null;
    server.close();
  });
  // Quiet startup check (v1.0.13): once, shortly after the app opens,
  // ask GitHub Releases whether a newer version exists. Only an actual
  // update notifies the renderer (the 'available' event) — when the app
  // is up to date, nothing happens at all.
  win.webContents.on('did-finish-load', () => {
    if (startupCheckDone || !app.isPackaged) return;
    startupCheckDone = true;
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 5000);
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(url);
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
