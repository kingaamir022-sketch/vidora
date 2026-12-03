/// <reference types="vite/client" />

import type { VidoraDesktop } from './lib/updater';

declare global {
  interface Window {
    /** Desktop shell bridge (electron/preload.cjs). Absent on the web build. */
    vidoraDesktop?: VidoraDesktop;
  }
}

export {};
