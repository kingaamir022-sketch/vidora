'use strict';
// Vexora desktop shell — Electron main process (v1.0.13).
//
// The app is a static Vite build (dist/). The main process serves dist/
// over a tiny localhost HTTP server (127.0.0.1 only, PINNED port —
// v1.0.31: a random port each launch wiped localStorage, and with it the
// saved login, on every restart) so the app runs exactly as it does in
// the browser: absolute asset paths, fetch() and media all work, which
// file:// loading would break. There is no remote server and no network
// access — the port is picked at startup and never exposed outside this
// computer.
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
const crypto = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const {
  buildAudioArgs,
  buildVideoArgs,
  progressPercent,
  resolveFfmpegCandidates,
  saveFiltersFor,
} = require('./ffmpegArgs.cjs');
const {
  PIPER_VOICE_ID,
  PIPER_VOICE_LABEL,
  VOSK_SAMPLE_RATE,
  buildPiperArgs,
  concatWavs,
  parseVoskWords,
  resolvePiperCandidates,
  resolvePiperVoiceCandidates,
  resolveVoskModelCandidates,
  splitSentences,
} = require('./aiEngines.cjs');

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

// v1.0.31 (BUG — login lost on every restart): the localhost server used
// to listen on a RANDOM port (listen(0)), so every launch was a NEW
// origin (127.0.0.1:<random>) and the browser threw away ALL localStorage
// — accounts, session, projects, settings — on every restart. That is why
// the user had to log in / sign up again every time she reopened the app.
// Fix 1: pin the server to a fixed port (first free of 17843–17845) so the
// origin — and therefore localStorage — is stable across launches.
// Fix 2 (belt and braces): accounts + session also live in a JSON file
// under Electron userData via the vidora:auth-store IPC bridge, so the
// login survives even if the port ever has to change.
const LOCAL_PORTS = [17843, 17844, 17845];

const AUTH_STORE_FILE = path.join(app.getPath('userData'), 'auth-store.json');

function readAuthStoreFile() {
  try {
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAuthStoreFile(store) {
  fs.mkdirSync(path.dirname(AUTH_STORE_FILE), { recursive: true });
  const tmp = `${AUTH_STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store));
  fs.renameSync(tmp, AUTH_STORE_FILE);
}

function setupAuthStore() {
  ipcMain.handle('vidora:auth-store-get', () => readAuthStoreFile());
  ipcMain.handle('vidora:auth-store-set', (_event, key, value) => {
    if (typeof key !== 'string' || key.length > 80) throw new Error('Bad auth store key.');
    const store = readAuthStoreFile();
    if (value === null || value === undefined) delete store[key];
    else store[key] = String(value);
    writeAuthStoreFile(store);
    return true;
  });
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
    server.on('error', (err) => {
      // v1.0.31: fixed port busy — try the next one, then a random port.
      if (LOCAL_PORTS.length > 0) {
        server.close();
        tryListen();
      } else {
        reject(err);
      }
    });
    const tryListen = () => {
      const port = LOCAL_PORTS.length > 0 ? LOCAL_PORTS.shift() : 0;
      server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    };
    tryListen();
  });
}

// v1.0.35: Home top-bar window controls (preload `window` bridge).
// Acts on the sender's own window, falling back to the main window;
// maximise toggles maximise/restore like the native title bar.
function setupWindowControls() {
  const target = (event) => BrowserWindow.fromWebContents(event.sender) || mainWin;
  ipcMain.on('vidora:window-minimise', (event) => {
    const win = target(event);
    if (win && !win.isDestroyed()) win.minimize();
  });
  ipcMain.on('vidora:window-maximise', (event) => {
    const win = target(event);
    if (!win || win.isDestroyed()) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
  ipcMain.on('vidora:window-close', (event) => {
    const win = target(event);
    if (win && !win.isDestroyed()) win.close();
  });
}

function createWindow(url) {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Vexora',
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
// v1.0.44: re-entry guards — a double-click must never start a second
// download or a second quitAndInstall.
let updateDownloadInFlight = false;
let updateInstallStarted = false;

function sendUpdateEvent(payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('vidora:update-event', payload);
}

// v1.0.48 item 1 — update transaction: before quitAndInstall, copy
// userData/auth-store.json into userData/backups/ with a manifest
// (version stamp + sha256). The renderer separately snapshots its
// localStorage keys (src/lib/updateGuard.ts) and health-checks the
// first launch after the update. Honest limit: the installer is
// unsigned; electron-updater verifies the download sha512 against
// the release manifest, but there is no publisher signature yet.
function backupUserDataBeforeUpdate(toVersion) {
  try {
    const userData = app.getPath('userData');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dir = path.join(userData, 'backups', `update-${app.getVersion()}-to-${toVersion || 'next'}-${stamp}`);
    fs.mkdirSync(dir, { recursive: true });
    const files = [];
    if (fs.existsSync(AUTH_STORE_FILE)) {
      const raw = fs.readFileSync(AUTH_STORE_FILE);
      fs.writeFileSync(path.join(dir, 'auth-store.json'), raw);
      files.push({ name: 'auth-store.json', size: raw.length, sha256: crypto.createHash('sha256').update(raw).digest('hex') });
    }
    const manifest = { fromVersion: app.getVersion(), toVersion: toVersion || null, at: Date.now(), files };
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    fs.writeFileSync(path.join(userData, 'pending-update.json'), JSON.stringify(manifest));
    return { ok: true, dir, files: files.length };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

function setupUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdateEvent({ type: 'checking' }));
  autoUpdater.on('update-available', (info) => sendUpdateEvent({ type: 'available', version: info.version, sha512: info.files && info.files[0] ? info.files[0].sha512 : undefined }));
  autoUpdater.on('update-not-available', (info) => sendUpdateEvent({ type: 'not-available', version: info.version }));
  autoUpdater.on('download-progress', (progress) => sendUpdateEvent({ type: 'progress', percent: Math.round(progress.percent) }));
  autoUpdater.on('update-downloaded', (info) => sendUpdateEvent({ type: 'downloaded', version: info.version, sha512: info.files && info.files[0] ? info.files[0].sha512 : undefined }));
  autoUpdater.on('error', (err) => sendUpdateEvent({ type: 'error', message: String((err && err.message) || err) }));

  ipcMain.handle('vidora:get-version', () => app.getVersion());
  ipcMain.handle('vidora:update-backup-info', () => {
    try {
      const raw = fs.readFileSync(path.join(app.getPath('userData'), 'pending-update.json'), 'utf8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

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
    if (updateDownloadInFlight) return true;
    updateDownloadInFlight = true;
    try {
      await autoUpdater.downloadUpdate();
    } finally {
      updateDownloadInFlight = false;
    }
    return true;
  });

  ipcMain.handle('vidora:update-install', (_event, toVersion) => {
    if (updateInstallStarted) return true;
    updateInstallStarted = true;
    backupUserDataBeforeUpdate(typeof toVersion === 'string' ? toVersion : null);
    // Let the renderer paint its "Installing…" state first; calling
    // quitAndInstall synchronously froze the window on "(Not
    // Responding)" with no feedback (v1.0.44 user report).
    setTimeout(() => autoUpdater.quitAndInstall(false, true), 250);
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

// ---- Phase 7 (v1.0.22): offline AI engines — Vosk STT + Piper TTS ----
// The renderer decodes audio and sends 16 kHz mono PCM (no file paths
// anywhere); main feeds it to the recogniser. Narration renders via the
// piper binary and comes back as WAV bytes the renderer imports as a
// File. Every engine is optional: a missing module/binary/model only
// makes the probe report unavailable — nothing here throws into the app.
let aiProbeCache = null;
let voskModule = undefined; // undefined = not tried yet; null = unavailable
let voskModelCache = null; // { dir, model } — one loaded model at a time
const piperChildren = new Set();

function loadVoskModule() {
  if (voskModule !== undefined) return voskModule;
  try {
    // eslint-disable-next-line global-require
    voskModule = require('vosk');
  } catch {
    voskModule = null;
  }
  return voskModule;
}

function firstExistingDir(candidates) {
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(c) && fs.statSync(c).isDirectory()) return c;
    } catch {
      // Not a usable dir — try the next candidate.
    }
  }
  return null;
}

function firstExistingFile(candidates) {
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    } catch {
      // Not a usable file — try the next candidate.
    }
  }
  return null;
}

function runBinary(args, { input, timeoutMs = 10000 } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(args[0], args.slice(1), { windowsHide: true });
    } catch {
      return resolve({ code: -1, stderr: '', stdout: '' });
    }
    let stdout = Buffer.alloc(0);
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // Already gone.
      }
    }, timeoutMs);
    child.stdout.on('data', (d) => {
      stdout = Buffer.concat([stdout, d]);
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString('utf-8');
    });
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ code: -1, stderr, stdout });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stderr, stdout });
    });
    if (input) {
      child.stdin.end(input);
    } else {
      child.stdin.end();
    }
  });
}

async function probeAi() {
  if (aiProbeCache) return aiProbeCache;
  const appRoot = path.join(__dirname, '..');
  const resourcesPath = process.resourcesPath || '';
  const vosk = loadVoskModule();
  const modelDir = firstExistingDir(
    resolveVoskModelCandidates({
      appRoot,
      envPath: process.env.VIDORA_VOSK_MODEL || '',
      platform: process.platform,
      resourcesPath,
    }),
  );
  const piperPath = firstExistingFile(
    resolvePiperCandidates({
      appRoot,
      envPath: process.env.VIDORA_PIPER_PATH || '',
      platform: process.platform,
      resourcesPath,
    }),
  );
  let piperOk = false;
  if (piperPath) {
    const r = await runBinary([piperPath, '--help'], { timeoutMs: 8000 });
    piperOk = r.code === 0;
  }
  const voicePath = firstExistingFile(
    resolvePiperVoiceCandidates({
      appRoot,
      envPath: process.env.VIDORA_PIPER_VOICE || '',
      platform: process.platform,
      resourcesPath,
    }),
  );
  aiProbeCache = {
    piper: {
      available: piperOk && voicePath !== null,
      binary: piperOk ? piperPath : null,
      reason: !piperPath
        ? 'Piper is not installed in this build.'
        : !piperOk
          ? 'Piper is present but did not start.'
          : !voicePath
            ? 'Piper voice is not downloaded.'
            : null,
      voice: voicePath ? PIPER_VOICE_ID : null,
      voiceLabel: voicePath ? PIPER_VOICE_LABEL : null,
      voicePath: voicePath || null,
    },
    vosk: {
      available: vosk !== null && modelDir !== null,
      model: modelDir,
      reason: !vosk
        ? 'Vosk is not installed in this build.'
        : !modelDir
          ? 'Vosk model is not downloaded.'
          : null,
    },
  };
  return aiProbeCache;
}

function getVoskModel(modelDir) {
  const vosk = loadVoskModule();
  if (!vosk) throw new Error('Vosk is not installed in this build.');
  if (voskModelCache && voskModelCache.dir === modelDir) return voskModelCache.model;
  const model = new vosk.Model(modelDir);
  voskModelCache = { dir: modelDir, model };
  return model;
}

function setupAiEngines() {
  ipcMain.handle('vidora:ai-probe', () => probeAi());

  ipcMain.handle('vidora:ai-transcribe', async (_event, spec) => {
    try {
      const probe = await probeAi();
      if (!probe.vosk.available) return { error: probe.vosk.reason || 'Vosk is unavailable.', ok: false };
      const pcm = spec && spec.pcmBytes ? Buffer.from(spec.pcmBytes) : null;
      if (!pcm || pcm.length < 2 || pcm.length % 2 !== 0) {
        return { error: 'No audio was sent for transcription.', ok: false };
      }
      const model = getVoskModel(probe.vosk.model);
      const vosk = loadVoskModule();
      const rec = new vosk.Recognizer({ model, sampleRate: VOSK_SAMPLE_RATE });
      rec.setWords(true);
      const words = [];
      const CHUNK = 8000; // 4000 samples of 16-bit mono, same as tools/transcribe.py
      for (let at = 0; at < pcm.length; at += CHUNK) {
        const slice = pcm.subarray(at, Math.min(pcm.length, at + CHUNK));
        let accepted = false;
        try {
          accepted = rec.acceptWaveform(slice);
        } catch {
          accepted = false;
        }
        if (accepted) {
          try {
            words.push(...parseVoskWords(JSON.parse(rec.result())));
          } catch {
            // A malformed partial result never fails the transcription.
          }
        }
        // Yield to the event loop every ~16 chunks so the UI stays live.
        if ((at / CHUNK) % 16 === 15) await new Promise((r) => setImmediate(r));
      }
      try {
        words.push(...parseVoskWords(JSON.parse(rec.finalResult())));
      } catch {
        // Final result parse failure — keep the words collected so far.
      }
      try {
        rec.free();
      } catch {
        // Already freed.
      }
      return { ok: true, words };
    } catch (err) {
      return { error: String((err && err.message) || err).slice(-500), ok: false };
    }
  });

  ipcMain.handle('vidora:ai-narrate', async (_event, spec) => {
    try {
      const probe = await probeAi();
      if (!probe.piper.available) return { error: probe.piper.reason || 'Piper is unavailable.', ok: false };
      const text = typeof spec?.text === 'string' ? spec.text.trim() : '';
      if (!text) return { error: 'No narration text.', ok: false };
      const chunks = splitSentences(text);
      if (chunks.length === 0) return { error: 'No narration text.', ok: false };
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidora-piper-'));
      const wavs = [];
      try {
        for (let i = 0; i < chunks.length; i++) {
          const outPath = path.join(tmpDir, `chunk-${i}.wav`);
          const child = spawn(probe.piper.binary, ['--model', probe.piper.voicePath || '', '--output_file', outPath], {
            windowsHide: true,
          });
          piperChildren.add(child);
          const done = new Promise((resolve) => {
            let stderr = '';
            child.stderr.on('data', (d) => {
              stderr += d.toString('utf-8');
            });
            child.on('error', () => resolve({ code: -1, stderr }));
            child.on('close', (code) => resolve({ code: code ?? -1, stderr }));
          });
          child.stdin.end(chunks[i], 'utf-8');
          const { code, stderr } = await done;
          piperChildren.delete(child);
          if (code !== 0) {
            return { error: `Piper failed: ${stderr.trim().slice(-300) || 'unknown error'}`, ok: false };
          }
          wavs.push(fs.readFileSync(outPath));
        }
        const { buffer, durationSeconds } = concatWavs(wavs);
        return { durationSeconds, ok: true, wavBytes: buffer };
      } finally {
        try {
          fs.rmSync(tmpDir, { force: true, recursive: true });
        } catch {
          // Temp cleanup is best-effort.
        }
      }
    } catch (err) {
      return { error: String((err && err.message) || err).slice(-500), ok: false };
    }
  });
}

// v1.0.44 (user PC report: double-click = "(Not Responding)" freeze):
// single-instance lock. Before, every double-click on the desktop icon
// spawned a SECOND full Electron instance fighting over the pinned
// localhost port + auth store. Now the second launch just brings the
// existing window to front and exits. quitAndInstall relaunch is
// unaffected: the old process quits before the new one starts.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
    }
  });
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  // CapCut-desktop feel: no browser menu bar — Vexora has its own top bar.
  Menu.setApplicationMenu(null);
  setupAuthStore();
  setupWindowControls();
  setupUpdater();
  setupNativeExport();
  setupAiEngines();
  if (!fs.existsSync(INDEX_FILE)) {
    dialog.showErrorBox(
      'Vexora is not built yet',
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
// Phase 7: same for piper children.
app.on('before-quit', () => {
  for (const job of ffmpegJobs.values()) cleanupJobFiles(job);
  ffmpegJobs.clear();
  for (const child of piperChildren) {
    try {
      child.kill('SIGKILL');
    } catch {
      // Already gone.
    }
  }
  piperChildren.clear();
});
