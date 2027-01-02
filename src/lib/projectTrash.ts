/**
 * v1.0.50 item 2 — undo-first: soft-delete Trash + project version
 * history.
 *
 * Delete is reversible: project Trash mein jata hai, 30 din rehta hai,
 * Restore se wapas aata hai. Hamesha ke liye delete sirf Trash ke
 * andar se, specific confirmation ke saath. 30 din ke baad purge
 * (hard delete) khud ho jata hai — soft-delete erasure nahi hai,
 * yeh UI mein saaf likha hai.
 *
 * Version history: save par snapshot (aakhri 20), restore hamesha
 * nayi current version banata hai — purani history kabhi nahi mitti.
 */
import type { VidoraProject } from '../schema/project';

export const TRASH_KEY = 'vexora.trash.v1';
export const VERSIONS_KEY = 'vexora.versions.v1';
export const TRASH_RETENTION_DAYS = 30;
export const VERSION_CAP = 20;

export interface TrashEntry {
  project: VidoraProject;
  deletedAt: string;
  purgeAt: string;
}

export interface ProjectVersion {
  at: string;
  project: VidoraProject;
  clips: number;
  tracks: number;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function countClips(project: VidoraProject): number {
  return project.tracks.reduce((n, t) => n + t.clips.length, 0);
}

/* ------------------------------------------------------------------ */
/* Trash (soft-delete)                                                 */
/* ------------------------------------------------------------------ */

export function loadTrash(storage: StorageLike | null = defaultStorage()): TrashEntry[] {
  try {
    const raw = storage?.getItem(TRASH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is TrashEntry =>
        Boolean(e) && typeof e === 'object' && typeof (e as TrashEntry).deletedAt === 'string' &&
        Boolean((e as TrashEntry).project?.id),
    );
  } catch {
    return [];
  }
}

function saveTrash(entries: TrashEntry[], storage: StorageLike | null): void {
  try {
    storage?.setItem(TRASH_KEY, JSON.stringify(entries));
  } catch {
    /* storage full — caller keeps in-memory state */
  }
}

export function moveToTrash(
  project: VidoraProject,
  now: Date = new Date(),
  storage: StorageLike | null = defaultStorage(),
): TrashEntry[] {
  const entry: TrashEntry = {
    deletedAt: now.toISOString(),
    project,
    purgeAt: new Date(now.getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
  };
  const entries = [entry, ...loadTrash(storage).filter((e) => e.project.id !== project.id)];
  saveTrash(entries, storage);
  return entries;
}

export function restoreFromTrash(
  id: string,
  storage: StorageLike | null = defaultStorage(),
): { entries: TrashEntry[]; project: VidoraProject | null } {
  const entries = loadTrash(storage);
  const found = entries.find((e) => e.project.id === id) ?? null;
  const next = entries.filter((e) => e.project.id !== id);
  saveTrash(next, storage);
  return { entries: next, project: found?.project ?? null };
}

export function permanentlyDeleteFromTrash(
  id: string,
  storage: StorageLike | null = defaultStorage(),
): TrashEntry[] {
  const next = loadTrash(storage).filter((e) => e.project.id !== id);
  saveTrash(next, storage);
  // Version history of a permanently deleted project goes too —
  // permanent erasure must actually erase.
  try {
    const all = loadAllVersions(storage);
    if (all[id]) {
      delete all[id];
      storage?.setItem(VERSIONS_KEY, JSON.stringify(all));
    }
  } catch {
    /* ignore */
  }
  return next;
}

/** Hard-delete entries past retention. Returns purged project ids. */
export function purgeExpiredTrash(
  now: Date = new Date(),
  storage: StorageLike | null = defaultStorage(),
): { entries: TrashEntry[]; purgedIds: string[] } {
  const entries = loadTrash(storage);
  const purged = entries.filter((e) => new Date(e.purgeAt).getTime() <= now.getTime());
  const kept = entries.filter((e) => new Date(e.purgeAt).getTime() > now.getTime());
  if (purged.length > 0) {
    saveTrash(kept, storage);
    for (const e of purged) permanentlyDeleteVersions(e.project.id, storage);
  }
  return { entries: kept, purgedIds: purged.map((e) => e.project.id) };
}

export function trashDaysLeft(entry: TrashEntry, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(entry.purgeAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
}

/* ------------------------------------------------------------------ */
/* Version history                                                     */
/* ------------------------------------------------------------------ */

function loadAllVersions(storage: StorageLike | null): Record<string, ProjectVersion[]> {
  try {
    const raw = storage?.getItem(VERSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, ProjectVersion[]>)
      : {};
  } catch {
    return {};
  }
}

function permanentlyDeleteVersions(id: string, storage: StorageLike | null): void {
  try {
    const all = loadAllVersions(storage);
    if (all[id]) {
      delete all[id];
      storage?.setItem(VERSIONS_KEY, JSON.stringify(all));
    }
  } catch {
    /* ignore */
  }
}

export function listVersions(
  projectId: string,
  storage: StorageLike | null = defaultStorage(),
): ProjectVersion[] {
  return loadAllVersions(storage)[projectId] ?? [];
}

/**
 * Snapshot on save. Dedupes an identical document; caps at the last
 * VERSION_CAP. Returns the version list (newest first).
 */
export function snapshotProject(
  project: VidoraProject,
  now: Date = new Date(),
  storage: StorageLike | null = defaultStorage(),
): ProjectVersion[] {
  const all = loadAllVersions(storage);
  const list = all[project.id] ?? [];
  const fingerprint = JSON.stringify({ ...project, updatedAt: '' });
  const newest = list[0];
  if (newest && JSON.stringify({ ...newest.project, updatedAt: '' }) === fingerprint) return list;
  const version: ProjectVersion = {
    at: now.toISOString(),
    clips: countClips(project),
    project: structuredClone(project),
    tracks: project.tracks.length,
  };
  const next = [version, ...list].slice(0, VERSION_CAP);
  all[project.id] = next;
  try {
    storage?.setItem(VERSIONS_KEY, JSON.stringify(all));
  } catch {
    /* storage full — history is best-effort, project itself is saved */
  }
  return next;
}

/** Honest diff summary: counts only, no fake line-diff. */
export function versionDiffSummary(from: ProjectVersion, current: VidoraProject): string {
  const clipDelta = countClips(current) - from.clips;
  const trackDelta = current.tracks.length - from.tracks;
  const parts: string[] = [];
  parts.push(clipDelta === 0 ? 'clips barabar' : clipDelta > 0 ? `${clipDelta} clip zyada ab` : `${-clipDelta} clip kam ab`);
  parts.push(trackDelta === 0 ? 'tracks barabar' : trackDelta > 0 ? `${trackDelta} track zyada ab` : `${-trackDelta} track kam ab`);
  return parts.join(' · ');
}

/**
 * Restore a version as the NEW current version. The pre-restore
 * current document is snapshotted first, so restore itself is
 * reversible and history is never destroyed.
 */
export function restoreVersion(
  projectId: string,
  versionAt: string,
  current: VidoraProject,
  now: Date = new Date(),
  storage: StorageLike | null = defaultStorage(),
): VidoraProject | null {
  const version = listVersions(projectId, storage).find((v) => v.at === versionAt);
  if (!version) return null;
  snapshotProject(current, now, storage);
  return { ...structuredClone(version.project), id: projectId, updatedAt: now.toISOString() };
}
