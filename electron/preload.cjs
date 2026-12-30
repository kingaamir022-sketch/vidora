'use strict';
// Vexora desktop shell — preload (v1.0.13).
// Minimal, secure bridge: the renderer gets read-only facts plus a narrow
// updater API (check / download / install / progress events / version).
// No Node access, no raw IPC — the app runs entirely in the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vidoraDesktop', {
  platform: process.platform,
  isDesktop: true,
  // v1.0.35: window controls for the Home top bar (Dashboard.tsx
  // renders Min/Max/Close only when this bridge exists, so the web
  // build never shows dead buttons). Fire-and-forget sends.
  window: {
    minimise: () => ipcRenderer.send('vidora:window-minimise'),
    maximise: () => ipcRenderer.send('vidora:window-maximise'),
    close: () => ipcRenderer.send('vidora:window-close'),
  },
  getVersion: () => ipcRenderer.invoke('vidora:get-version'),
  updates: {
    check: () => ipcRenderer.invoke('vidora:update-check'),
    download: () => ipcRenderer.invoke('vidora:update-download'),
    install: (toVersion) => ipcRenderer.invoke('vidora:update-install', toVersion),
    backupInfo: () => ipcRenderer.invoke('vidora:update-backup-info'),
    onEvent: (cb) => {
      const handler = (_event, payload) => cb(payload);
      ipcRenderer.on('vidora:update-event', handler);
      return () => ipcRenderer.removeListener('vidora:update-event', handler);
    },
  },
  // Phase 6 (v1.0.21): native FFmpeg export. The renderer renders frames
  // and mixes audio; the main process owns the binary, the Save dialog
  // and the temp files. Frames stream to ffmpeg's stdin (sendFrame is
  // fire-and-forget; checkpoint is the backpressure valve).
  nativeExport: {
    probe: () => ipcRenderer.invoke('vidora:ffmpeg-probe'),
    start: (spec) => ipcRenderer.invoke('vidora:ffmpeg-start', spec),
    sendAudio: (jobId, wavBytes) => ipcRenderer.invoke('vidora:ffmpeg-send-audio', jobId, wavBytes),
    begin: (jobId) => ipcRenderer.invoke('vidora:ffmpeg-begin', jobId),
    sendFrame: (jobId, rgba) => ipcRenderer.send('vidora:ffmpeg-frame', jobId, rgba),
    checkpoint: (jobId) => ipcRenderer.invoke('vidora:ffmpeg-checkpoint', jobId),
    finish: (jobId) => ipcRenderer.invoke('vidora:ffmpeg-finish', jobId),
    cancel: (jobId) => ipcRenderer.invoke('vidora:ffmpeg-cancel', jobId),
    transcodeAudio: (spec) => ipcRenderer.invoke('vidora:ffmpeg-transcode-audio', spec),
    reveal: (filePath) => ipcRenderer.invoke('vidora:ffmpeg-reveal', filePath),
    onProgress: (cb) => {
      const handler = (_event, payload) => cb(payload);
      ipcRenderer.on('vidora:native-export-progress', handler);
      return () => ipcRenderer.removeListener('vidora:native-export-progress', handler);
    },
  },
  // v1.0.31: durable auth store — accounts + session live in a JSON file
  // under Electron userData, so the login survives app restarts even if
  // the localhost port ever changes (localStorage is origin-bound).
  // Only the four vidora.* auth keys travel here; never a password.
  authStore: {
    getAll: () => ipcRenderer.invoke('vidora:auth-store-get'),
    set: (key, value) => ipcRenderer.invoke('vidora:auth-store-set', key, value),
  },
  // Phase 7 (v1.0.22): offline AI engines — Vosk STT + Piper TTS.
  // The renderer decodes audio to 16 kHz mono PCM and sends the bytes;
  // narration comes back as WAV bytes the renderer imports as a File.
  ai: {
    probe: () => ipcRenderer.invoke('vidora:ai-probe'),
    transcribe: (spec) => ipcRenderer.invoke('vidora:ai-transcribe', spec),
    narrate: (spec) => ipcRenderer.invoke('vidora:ai-narrate', spec),
  },
});
