/**
 * v1.0.27 — owner-uploaded templates (user order 2026-12-10: CapCut
 * templates contain videos; make the same type in Vexora and upload
 * them on the owner account).
 *
 * Same Drive-as-server pattern as the v1.0.25 grants registry: the
 * shared store is a JSON registry file in the owner's Google Drive
 * (anyone-with-link read), holding template definitions + the owner's
 * hashed email + display name — never passwords. Writing that Drive
 * file needs the owner's Google sign-in, which the app cannot do on
 * its own, so publishing works in honest stages:
 *   1. The template is saved locally and appears immediately, clearly
 *      labelled "Local only" until it reaches Drive.
 *   2. The owner panel produces the full registry JSON to paste into
 *      the Drive file (exactly like the grants registry entry).
 *   3. Every install reads the registry URL and shows the owner's
 *      published templates as owner templates.
 * A Drive writer can be injected (tests use a mock); only a verified
 * writer success marks a template as Drive-published. Nothing here
 * fakes an upload.
 */
import { emailHash, isOwnerEmail, OWNER_EMAIL } from './auth';
import { registerRuntimeTemplates, TEMPLATE_CATALOG, type TemplateCategory, type TemplateDef } from './templates';
import type { VidoraProject } from '../schema/project';

export const OWNER_NAME = 'Muhammad Aamir';
export const OWNER_TEMPLATES_KEY = 'vidora.ownerTemplates.v1';
export const TEMPLATE_REGISTRY_URL_KEY = 'vidora.templates.registryUrl.v1';

export interface OwnerTemplateRegistryFile {
  version: 1;
  ownerName: string;
  ownerEmailHash: string;
  updatedAt: number;
  templates: TemplateDef[];
}

export interface TemplateRegistryWriter {
  write(file: OwnerTemplateRegistryFile): Promise<void>;
}

export type PublishStatus = 'drive' | 'local';

export interface PublishResult {
  template: TemplateDef;
  status: PublishStatus;
  registry: OwnerTemplateRegistryFile;
  note: string;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

const CATEGORIES = new Set<string>([
  'Intro', 'Outro', 'Social', 'Promo', 'Vlog', 'AI', 'Meme', 'School',
  'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Lyrics',
]);

/** Validate one registry/local row into a TemplateDef (null = reject). */
export function validateTemplateDef(raw: unknown): TemplateDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || !t.id || typeof t.name !== 'string' || !t.name) return null;
  if (typeof t.category !== 'string' || !CATEGORIES.has(t.category)) return null;
  if (!Array.isArray(t.items) || !Array.isArray(t.slots) || !Array.isArray(t.rows)) return null;
  const duration = typeof t.duration === 'number' && t.duration > 0 ? t.duration : 5;
  return {
    category: t.category as TemplateCategory,
    description: typeof t.description === 'string' ? t.description : '',
    duration,
    featured: t.featured === true,
    id: t.id,
    items: t.items as TemplateDef['items'],
    name: t.name,
    ownerEmailHash: typeof t.ownerEmailHash === 'string' ? t.ownerEmailHash : undefined,
    ownerName: typeof t.ownerName === 'string' ? t.ownerName : OWNER_NAME,
    pro: t.pro === true,
    publishedAt: typeof t.publishedAt === 'number' ? t.publishedAt : undefined,
    ratio: (typeof t.ratio === 'string' ? t.ratio : '9:16') as TemplateDef['ratio'],
    rows: t.rows.filter((r): r is string => typeof r === 'string'),
    slots: t.slots as TemplateDef['slots'],
    source: t.source === 'drive' || t.source === 'local' || t.source === 'builtin-owner' ? t.source : 'owner-upload',
  };
}

export function parseOwnerTemplateRegistry(data: unknown): TemplateDef[] {
  const rows = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { templates?: unknown }).templates)
      ? ((data as { templates: unknown[] }).templates)
      : [];
  return rows
    .map(validateTemplateDef)
    .filter((t): t is TemplateDef => t !== null)
    .map((t) => ({ ...t, source: t.source === 'local' ? 'drive' as const : t.source }));
}

export function listLocalOwnerTemplates(): TemplateDef[] {
  try {
    const raw = storage()?.getItem(OWNER_TEMPLATES_KEY);
    if (!raw) return [];
    return parseOwnerTemplateRegistry(JSON.parse(raw)).map((t) => ({
      ...t,
      source: t.source === 'drive' ? 'drive' as const : 'local' as const,
    }));
  } catch {
    return [];
  }
}

function saveLocalOwnerTemplates(defs: TemplateDef[]): void {
  storage()?.setItem(OWNER_TEMPLATES_KEY, JSON.stringify({ templates: defs }));
}

/** Built-in set seeded as uploaded by the owner account. */
export function seededOwnerTemplates(): TemplateDef[] {
  return TEMPLATE_CATALOG.map((t) => ({ ...t, ownerName: OWNER_NAME, source: 'builtin-owner' as const }));
}

export async function buildRegistryFile(templates: TemplateDef[]): Promise<OwnerTemplateRegistryFile> {
  return {
    version: 1,
    ownerName: OWNER_NAME,
    ownerEmailHash: await emailHash(OWNER_EMAIL),
    updatedAt: Date.now(),
    templates,
  };
}

/**
 * Owner-only publish. Saves locally first (labelled local), then tries
 * the injected Drive writer; only its success earns the Drive label.
 */
export async function publishOwnerTemplate(
  actorEmail: string,
  def: TemplateDef,
  writer?: TemplateRegistryWriter,
): Promise<PublishResult> {
  if (!isOwnerEmail(actorEmail)) throw new Error('Only the owner can upload templates.');
  const ownerEmailHash = await emailHash(OWNER_EMAIL);
  const template: TemplateDef = {
    ...def,
    ownerEmailHash,
    ownerName: OWNER_NAME,
    publishedAt: def.publishedAt ?? Date.now(),
    source: 'local',
  };
  const existing = listLocalOwnerTemplates().filter((t) => t.id !== template.id);
  const all = [template, ...existing];
  saveLocalOwnerTemplates(all);
  registerRuntimeTemplates(all);
  const registry = await buildRegistryFile(all.map((t) => ({ ...t, source: 'drive' as const })));
  if (writer) {
    try {
      await writer.write(registry);
      const published = { ...template, source: 'drive' as const };
      saveLocalOwnerTemplates([published, ...existing]);
      registerRuntimeTemplates([published]);
      return { template: published, status: 'drive', registry, note: 'Published to the Drive template registry.' };
    } catch {
      return {
        template,
        status: 'local',
        registry,
        note: 'Drive write failed — saved on this PC only (Local only). Paste the registry JSON into your Drive file to publish.',
      };
    }
  }
  return {
    template,
    status: 'local',
    registry,
    note: 'Saved on this PC (Local only). Paste the registry JSON into your Drive template file so other users see it.',
  };
}

export function templateRegistryUrl(): string {
  return storage()?.getItem(TEMPLATE_REGISTRY_URL_KEY) ?? '';
}

export function setTemplateRegistryUrl(url: string): void {
  if (url.trim()) storage()?.setItem(TEMPLATE_REGISTRY_URL_KEY, url.trim());
  else storage()?.removeItem(TEMPLATE_REGISTRY_URL_KEY);
}

/** Read the owner's Drive template registry (anyone-with-link JSON). */
export async function fetchDriveOwnerTemplates(
  url: string = templateRegistryUrl(),
  fetchFn: typeof fetch = fetch,
): Promise<TemplateDef[]> {
  if (!url) return [];
  const response = await fetchFn(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Template registry could not be read (${response.status}).`);
  const defs = parseOwnerTemplateRegistry(await response.json());
  registerRuntimeTemplates(defs);
  return defs;
}

/** Register local owner uploads so search/Use template find them. */
export function registerLocalOwnerTemplates(): TemplateDef[] {
  const defs = listLocalOwnerTemplates();
  registerRuntimeTemplates(defs);
  return defs;
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'template';
}

/**
 * Turn the current project into an uploadable template definition:
 * text/sticker/shape/background clips become items, video/image clips
 * become replaceable media slots (their footage is NOT uploaded).
 */
export function templateFromProject(project: VidoraProject, name?: string): TemplateDef {
  const items: TemplateDef['items'] = [];
  const slots: TemplateDef['slots'] = [];
  let end = 0;
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      end = Math.max(end, clip.start + clip.duration);
      const base = {
        duration: clip.duration,
        positionX: clip.positionX ?? 0,
        positionY: clip.positionY ?? 0,
        scale: clip.scale ?? 1,
        start: clip.start,
      };
      if (clip.type === 'text' && clip.text) {
        items.push({ ...base, content: clip.text.content, kind: 'text', presetId: 'bold-title' });
      } else if (clip.type === 'sticker' && clip.sticker) {
        const sid = clip.sticker.id;
        if (sid.startsWith('bg-')) {
          items.push({ ...base, backgroundId: sid.slice(3), kind: 'background' });
        } else if (sid.startsWith('shape-')) {
          items.push({ ...base, fill: '#7C3AED', kind: 'shape', shapeKind: sid.slice(6) });
        } else {
          items.push({ ...base, kind: 'sticker', stickerId: sid });
        }
      } else if (clip.type === 'video' || clip.type === 'image') {
        slots.push({
          duration: clip.duration,
          id: `slot-${slots.length + 1}`,
          label: clip.name.replace(/^▶\s*/, '') || `Clip ${slots.length + 1}`,
          start: clip.start,
        });
      }
    }
  }
  const title = (name ?? project.name).trim() || 'Owner template';
  return {
    category: 'Social',
    description: `Uploaded by ${OWNER_NAME} (owner).`,
    duration: Math.max(3, Math.round(end * 10) / 10),
    featured: false,
    id: `owner-${slug(title)}-${Date.now().toString(36)}`,
    items,
    name: title,
    ownerName: OWNER_NAME,
    pro: false,
    ratio: project.aspectRatio === 'custom' ? '9:16' : project.aspectRatio,
    rows: [],
    slots,
    source: 'local',
  };
}
