import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

/**
 * v1.0.43 mobile shell detection. Mobile layout activates inside the
 * Capacitor Android app OR on phone-width viewports (<= 820 CSS px).
 * Desktop widths keep the exact desktop layout — nothing changes there.
 */
export const MOBILE_MAX_WIDTH = 820;

export function isNativeMobile(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isMobileWidth(width: number): boolean {
  return width <= MOBILE_MAX_WIDTH;
}

export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState<boolean>(
    () => isNativeMobile() || (typeof window !== 'undefined' && isMobileWidth(window.innerWidth)),
  );
  useEffect(() => {
    if (isNativeMobile()) {
      setMobile(true);
      return undefined;
    }
    const mq = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return mobile;
}

/** Bottom tab bar (mobile style: home, templates, create, projects, me). */
export const MOBILE_TABS = ['Home', 'Templates', 'Create', 'Projects', 'Me'] as const;
export type MobileTab = (typeof MOBILE_TABS)[number];

/**
 * Mobile editor bottom tool rail, evidenced order (see
 * docs/reference/capcut/MOBILE-CHECK-2026-12-14.md): Edit, Audio, Text,
 * Stickers, Effects, Transitions, Filters, Captions, Animation, Adjust,
 * Media, Templates. Each opens the existing desktop panel as a sheet.
 */
export const MOBILE_EDITOR_TOOLS = [
  'Edit',
  'Audio',
  'Text',
  'Stickers',
  'Effects',
  'Transitions',
  'Filters',
  'Captions',
  'Animation',
  'Adjust',
  'Media',
  'Templates',
] as const;
export type MobileEditorTool = (typeof MOBILE_EDITOR_TOOLS)[number];

/** AI tools row on mobile home (same six as desktop home tiles). */
export const MOBILE_AI_TOOLS = [
  'AI video',
  'AI image',
  'Extend video',
  'AI edit',
  'Enhance quality',
  'AI remove',
] as const;
