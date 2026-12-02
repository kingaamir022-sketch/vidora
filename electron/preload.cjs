'use strict';
// Vidora desktop shell — preload (v1.0.11).
// Minimal, secure bridge: the renderer gets read-only facts only.
// No Node access, no IPC channels — the app runs entirely in the page.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('vidoraDesktop', {
  platform: process.platform,
  isDesktop: true,
});
