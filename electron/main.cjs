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
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { execFile, spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  buildAudioArgs,
  buildVideoArgs,
  progressPercent,
  resolveFfmpegCandidates,
  saveFiltersFor,
} = require('./ffmpegArgs.cjs');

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

// v1.0.21 (Phase 6): native FFmpeg export. The renderer renders frames
// and mixes audio exactly as the web engine does; the MAIN process owns
// the ffmpeg binary, the Save dialog, and the temp files, and streams
// raw RGBA frames into ffmpeg's stdin (never a temp file — 1 min of
// 1080p30 RGBA is ~11 GB). Audio goes via a small temp WAV. The bridge
// is the same narrow shape as the updater bridge (preload.cjs):
// probe/start/sendAudio/begin/frame/checkpoint/finish/cancel +
// transcodeAudio (MP3/WAV) + reveal. No Node access in the renderer.
let ffmpegProbeCache = null;
const ffmpegJobs = new Map();

function sendNativeExportEvent(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('vidora:native-export-progress', payload);
}

function probeOneBinary(candidate) {
  return new Promise((resolve) => {
    execFile(candidate, ['-version'], { timeout: 5000 }, (err, stdout) => {
      if (err) return resolve(null);
      const first = String(stdout || '').split('\n')[0] || '';
      const m = first.match(/ffmpeg version (\S+)/);
      resolve({ path: candidate, version: m ? m[1] : first.trim() || 'unknown' });
    });
  });
}

async function probeFfmpeg() {
  if (ffmpegProbeCache) return ffmpegProbeCache;
  const candidates = resolveFfmpegCandidates({
    appRoot: path.join(__dirname, '..'),
    envPath: process.env.VIDORA_FFMPEG_PATH || '',
    platform: process.platform,
    resourcesPath: process.resourcesPath,
  });
  for (const candidate of candidates) {
    const found = await probeOneBinary(candidate);
    if (found) {
      ffmpegProbeCache = { available: true, path: found.path, version: found.version };
      return ffmpegProbeCache;
    }
  }
  ffmpegProbeCache = { available: false, path: null, version: null };
  return ffmpegProbeCache;
}

function newJobId() {
  return `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultSaveDir() {
  for (const name of ['videos', 'documents', 'home']) {
    try {
      const dir = app.getPath(name);
      if (dir && fs.existsSync(dir)) return dir;
    } catch {
      // getPath can throw on minimal systems — fall through.
    }
  }
  return os.homedir();
}

function cleanupJobFiles(job) {
  if (job.audioPath) fs.unlink(job.audioPath, () => {});
  if (job.child) {
    try {
      job.child.kill('SIGKILL');
    } catch {
      // Already dead — nothing to do.
    }
  }
}

function waitForDrain(job) {
  if (!job.stdinBlocked) return Promise.resolve();
  return new Promise((resolve) => job.drainWaiters.push(resolve));
}

function setupNativeExport() {
  ipcMain.handle('vidora:ffmpeg-probe', () => probeFfmpeg());

  ipcMain.handle('vidora:ffmpeg-start', async (_event, spec) => {
    const format = spec && (spec.format === 'mov' ? 'mov' : 'mp4');
    const width = Number(spec?.width);
    const height = Number(spec?.height);
    const fps = Number(spec?.fps);
    if (!Number.isInteger(width) || width < 2 || !Number.isInteger(height) || height < 2) {
      return { ok: false, error: 'Bad export size.' };
    }
    if (![24, 25, 30, 50, 60].includes(fps)) return { ok: false, error: 'Bad frame rate.' };
    if (!['fast', 'recommended', 'high'].includes(spec?.quality)) return { ok: false, error: 'Bad quality.' };
    const probe = await probeFfmpeg();
    if (!probe.available) return { ok: false, error: 'FFmpeg is not available in this app.' };
    const fileName = String(spec?.fileName || 'vidora-export').replace(/[^\w\-. ]+/g, '').trim() || 'vidora-export';
    const result = await dialog.showSaveDialog({
      defaultPath: path.join(defaultSaveDir(), `${fileName}.${format}`),
      filters: saveFiltersFor(format),
    });
    if (result.canceled || !result.filePath) return { cancelled: true };
    const jobId = newJobId();
    ffmpegJobs.set(jobId, {
      audioPath: null,
      child: null,
      drainWaiters: [],
      duration: Number(spec?.duration) || 0,
      exitPromise: null,
      filePath: result.filePath,
      framesReceived: 0,
      lastPercent: -1,
      spec: { ...spec, format },
      stderrTail: '',
      stdinBlocked: false,
    });
    return { filePath: result.filePath, jobId, ok: true };
  });

  ipcMain.handle('vidora:ffmpeg-send-audio', async (_event, jobId, wavBytes) => {
    const job = ffmpegJobs.get(jobId);
    if (!job) return { ok: false, error: 'Unknown export job.' };
    const tmp = path.join(os.tmpdir(), `vidora-ffmpeg-${jobId}.wav`);
    try {
      await fs.promises.writeFile(tmp, Buffer.from(wavBytes));
    } catch (err) {
      return { ok: false, error: `Could not write the audio mix: ${String((err && err.message) || err)}` };
    }
    job.audioPath = tmp;
    return { ok: true };
  });

  ipcMain.handle('vidora:ffmpeg-begin', async (_event, jobId) => {
    const job = ffmpegJobs.get(jobId);
    if (!job) return { ok: false, error: 'Unknown export job.' };
    if (job.child) return { ok: false, error: 'Export already started.' };
    const probe = await probeFfmpeg();
    if (!probe.available) return { ok: false, error: 'FFmpeg is not available in this app.' };
    const s = job.spec;
    const args = buildVideoArgs({
      audioPath: s.includeAudio ? job.audioPath : null,
      format: s.format,
      fps: s.fps,
      hasAudio: Boolean(s.includeAudio && job.audioPath),
      height: s.height,
      outputPath: job.filePath,
      quality: s.quality,
      width: s.width,
    });
    let child;
    try {
      child = spawn(probe.path, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    } catch (err) {
      return { ok: false, error: `Could not start FFmpeg: ${String((err && err.message) || err)}` };
    }
    job.child = child;
    job.exitPromise = new Promise((resolve) => {
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        const text = chunk.toString('utf8');
        stderr += text;
        if (stderr.length > 8192) stderr = stderr.slice(-8192);
        job.stderrTail = stderr;
        const pct = progressPercent(text, job.duration);
        if (pct !== null && pct > job.lastPercent) {
          job.lastPercent = pct;
          sendNativeExportEvent({ jobId, percent: Math.round(pct), type: 'progress' });
        }
      });
      child.on('error', (err) => resolve({ code: -1, error: String((err && err.message) || err) }));
      child.on('close', (code) => resolve({ code, error: null }));
    });
    child.stdin.on('drain', () => {
      job.stdinBlocked = false;
      const waiters = job.drainWaiters.splice(0);
      waiters.forEach((resolve) => resolve());
    });
    child.stdin.on('error', () => {
      // Stdin breaks when ffmpeg is killed on cancel — finish() reports it.
    });
    return { ok: true };
  });

  ipcMain.on('vidora:ffmpeg-frame', (_event, jobId, rgba) => {
    const job = ffmpegJobs.get(jobId);
    if (!job || !job.child || !job.child.stdin || job.child.stdin.destroyed) return;
    job.framesReceived += 1;
    const ok = job.child.stdin.write(Buffer.isBuffer(rgba) ? rgba : Buffer.from(rgba));
    if (!ok) job.stdinBlocked = true;
  });

  ipcMain.handle('vidora:ffmpeg-checkpoint', async (_event, jobId) => {
    const job = ffmpegJobs.get(jobId);
    if (!job) return { ok: false, error: 'Unknown export job.' };
    await waitForDrain(job);
    return { framesReceived: job.framesReceived, ok: true };
  });

  ipcMain.handle('vidora:ffmpeg-finish', async (_event, jobId) => {
    const job = ffmpegJobs.get(jobId);
    if (!job) return { ok: false, error: 'Unknown export job.' };
    ffmpegJobs.delete(jobId);
    try {
      if (job.child && job.child.stdin && !job.child.stdin.destroyed) job.child.stdin.end();
      const exit = job.exitPromise ? await job.exitPromise : { code: -1, error: 'FFmpeg never started.' };
      if (job.audioPath) fs.unlink(job.audioPath, () => {});
      if (exit.code !== 0) {
        fs.unlink(job.filePath, () => {});
        return { error: (exit.error || job.stderrTail || 'FFmpeg failed.').slice(-500), ok: false };
      }
      const stat = await fs.promises.stat(job.filePath);
      return { filePath: job.filePath, ok: true, size: stat.size };
    } catch (err) {
      fs.unlink(job.filePath, () => {});
      return { error: String((err && err.message) || err).slice(-500), ok: false };
    }
  });

  ipcMain.handle('vidora:ffmpeg-cancel', async (_event, jobId) => {
    const job = ffmpegJobs.get(jobId);
    if (!job) return true;
    ffmpegJobs.delete(jobId);
    cleanupJobFiles(job);
    if (job.child) {
      try {
        await job.exitPromise;
      } catch {
        // Kill already happened — nothing more to do.
      }
    }
    fs.unlink(job.filePath, () => {});
    if (job.audioPath) fs.unlink(job.audioPath, () => {});
    return true;
  });

  ipcMain.handle('vidora:ffmpeg-transcode-audio', async (_event, spec) => {
    const format = spec && spec.format === 'mp3' ? 'mp3' : 'wav';
    const fileName = String(spec?.fileName || 'vidora-export').replace(/[^\w\-. ]+/g, '').trim() || 'vidora-export';
    const result = await dialog.showSaveDialog({
      defaultPath: path.join(defaultSaveDir(), `${fileName}.${format}`),
      filters: saveFiltersFor(format),
    });
    if (result.canceled || !result.filePath) return { cancelled: true };
    const tmp = path.join(os.tmpdir(), `vidora-audio-${Date.now().toString(36)}.wav`);
    try {
      await fs.promises.writeFile(tmp, Buffer.from(spec.wavBytes));
      if (format === 'wav') {
        await fs.promises.copyFile(tmp, result.filePath);
      } else {
        const probe = await probeFfmpeg();
        if (!probe.available) return { error: 'FFmpeg is not available in this app.', ok: false };
        const args = buildAudioArgs({ audioPath: tmp, outputPath: result.filePath });
        const code = await new Promise((resolve) => {
          const child = spawn(probe.path, args, { stdio: ['ignore', 'ignore', 'pipe'] });
          child.stderr.on('data', () => {
            // MP3 transcodes are short — stderr is only read for debugging.
          });
          child.on('error', () => resolve(-1));
          child.on('close', (c) => resolve(c));
        });
        if (code !== 0) {
          fs.unlink(result.filePath, () => {});
          return { error: 'FFmpeg failed to encode the MP3.', ok: false };
        }
      }
      const stat = await fs.promises.stat(result.filePath);
      return { filePath: result.filePath, ok: true, size: stat.size };
    } catch (err) {
      fs.unlink(result.filePath, () => {});
      return { error: String((err && err.message) || err).slice(-500), ok: false };
    } finally {
      fs.unlink(tmp, () => {});
    }
  });

  ipcMain.handle('vidora:ffmpeg-reveal', async (_event, filePath) => {
    try {
      if (!filePath || !fs.existsSync(filePath)) return false;
      shell.showItemInFolder(filePath);
      return true;
    } catch {
      return false;
    }
  });
}

app.whenReady().then(async () => {
  // CapCut-desktop feel: no browser menu bar — Vidora has its own top bar.
  Menu.setApplicationMenu(null);
  setupUpdater();
  setupNativeExport();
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

// Phase 6: never leave an ffmpeg child running after the app quits.
app.on('before-quit', () => {
  for (const job of ffmpegJobs.values()) cleanupJobFiles(job);
  ffmpegJobs.clear();
});
