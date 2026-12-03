'use strict';
// Vidora desktop shell — preload (v1.0.13).
// Minimal, secure bridge: the renderer gets read-only facts plus a narrow
// updater API (check / download / install / progress events / version).
// No Node access, no raw IPC — the app runs entirely in the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vidoraDesktop', {
  platform: process.platform,
  isDesktop: true,
  getVersion: () => ipcRenderer.invoke('vidora:get-version'),
  updates: {
    check: () => ipcRenderer.invoke('vidora:update-check'),
    download: () => ipcRenderer.invoke('vidora:update-download'),
    install: () => ipcRenderer.invoke('vidora:update-install'),
    onEvent: (cb) => {
      const handler = (_event, payload) => cb(payload);
      ipcRenderer.on('vidora:update-event', handler);
      return () => ipcRenderer.removeListener('vidora:update-event', handler);
    },
  },
});
