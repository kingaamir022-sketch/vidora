'use strict';
// Vidora desktop shell — Electron main process (v1.0.11).
//
// The app is a static Vite build (dist/). The main process serves dist/
// over a tiny localhost HTTP server (127.0.0.1 only, dynamic port) so the
// app runs exactly as it does in the browser: absolute asset paths,
// fetch() and media all work, which file:// loading would break. There is
// no remote server and no network access — the port is picked at startup
// and never exposed outside this computer.
const { app, BrowserWindow, Menu, dialog } = require('electron');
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

app.whenReady().then(async () => {
  // CapCut-desktop feel: no browser menu bar — Vidora has its own top bar.
  Menu.setApplicationMenu(null);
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
  win.on('closed', () => server.close());
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(url);
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
