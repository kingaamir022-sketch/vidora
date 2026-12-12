/**
 * v1.0.27 — CapCut-style template videos + owner-uploaded templates
 * (user order 2026-12-10, screenshot of the Templates page on her PC).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { OWNER_EMAIL } from '../lib/auth';
import {
  fetchDriveOwnerTemplates,
  parseOwnerTemplateRegistry,
  publishOwnerTemplate,
  seededOwnerTemplates,
  templateFromProject,
  validateTemplateDef,
} from '../lib/ownerTemplates';
import { allTemplates, applyTemplate, TEMPLATE_CATALOG } from '../lib/templates';
import { SAMPLE_PROJECT } from '../schema/project';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('v1.0.27 template video previews', () => {
  it('TemplateThumb is an animated canvas video preview, not flat gradient+shape', () => {
    const src = read('components/TemplateThumb.tsx');
    expect(src).toContain('data-template-preview="animated-video"');
    // v1.0.30: the scene still comes from drawRealSceneFrame, baked
    // once via realSceneCanvas (per-frame re-render measured 2 fps).
    expect(src).toContain('realSceneCanvas');
    expect(src).toContain('bakeShots');
    expect(src).toContain('requestAnimationFrame');
    expect(src).toContain('IntersectionObserver');
    expect(src).toContain('prefers-reduced-motion');
    expect(src).toContain('BUG-CF-033');
    expect(src).not.toMatch(/className=\{`relative overflow-hidden/);
  });

  it('both template surfaces use the animated preview and owner labels', () => {
    expect(read('components/home/TemplatesPage.tsx')).toContain('Upload template');
    // v1.0.35 (B21): the duplicated "@owner" card label was removed;
    // owner attribution now shows once (section heading / source tag).
    const page = read('components/home/TemplatesPage.tsx');
    expect(page).toContain('Owner templates — Muhammad Aamir');
    expect(page).toContain("'Owner upload'");
    expect(page).not.toContain('@{t.ownerName}');
    expect(read('components/TemplatesPanel.tsx')).toContain('TemplateThumb');
    expect(read('components/TemplatesPanel.tsx')).toContain('registerLocalOwnerTemplates');
  });
});

describe('v1.0.27 owner templates', () => {
  it('built-in set is seeded as uploaded by the owner account', () => {
    const seeded = seededOwnerTemplates();
    expect(seeded.length).toBe(TEMPLATE_CATALOG.length);
    expect(seeded.every((t) => t.ownerName === 'Muhammad Aamir' && t.source === 'builtin-owner')).toBe(true);
    expect(TEMPLATE_CATALOG.every((t) => t.ownerName === 'Muhammad Aamir')).toBe(true);
  });

  it('non-owner cannot publish; owner publish without Drive writer is honestly local', async () => {
    const def = templateFromProject(SAMPLE_PROJECT, 'My Owner Cut');
    await expect(publishOwnerTemplate('friend@example.com', def)).rejects.toThrow('Only the owner');
    const result = await publishOwnerTemplate(OWNER_EMAIL, def);
    expect(result.status).toBe('local');
    expect(result.template.source).toBe('local');
    expect(result.template.ownerName).toBe('Muhammad Aamir');
    expect(result.template.ownerEmailHash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.note).toContain('Local only');
    expect(result.registry.ownerEmailHash).toBe(result.template.ownerEmailHash);
    expect(JSON.stringify(result.registry)).not.toContain(OWNER_EMAIL);
    // Registered at runtime: searchable and usable like a built-in.
    expect(allTemplates().some((t) => t.id === result.template.id)).toBe(true);
    const project = applyTemplate(SAMPLE_PROJECT, result.template.id);
    expect(project).not.toBeNull();
    expect(project!.tracks.some((t) => t.clips.length > 0)).toBe(true);
  });

  it('verified Drive writer earns the drive label; failing writer stays local', async () => {
    const def = templateFromProject(SAMPLE_PROJECT, 'Drive Cut');
    const writer = { write: vi.fn(async () => undefined) };
    const ok = await publishOwnerTemplate(OWNER_EMAIL, def, writer);
    expect(writer.write).toHaveBeenCalledOnce();
    expect(ok.status).toBe('drive');
    expect(ok.template.source).toBe('drive');

    const bad = { write: vi.fn(async () => { throw new Error('nope'); }) };
    const failed = await publishOwnerTemplate(OWNER_EMAIL, { ...def, id: 'owner-fail-1' }, bad);
    expect(failed.status).toBe('local');
    expect(failed.note).toContain('Drive write failed');
  });

  it('Drive registry fetch parses, validates and registers owner templates', async () => {
    const def = { ...templateFromProject(SAMPLE_PROJECT, 'Remote Cut'), source: 'drive' as const };
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ version: 1, templates: [def, { id: 'broken' }, null] }),
    })) as unknown as typeof fetch;
    const defs = await fetchDriveOwnerTemplates('https://drive.example/registry.json', fetchFn);
    expect(defs).toHaveLength(1);
    expect(defs[0].name).toBe('Remote Cut');
    expect(allTemplates().some((t) => t.id === def.id)).toBe(true);
    expect(parseOwnerTemplateRegistry({ templates: 'nope' })).toEqual([]);
    expect(validateTemplateDef({ id: 'x' })).toBeNull();
  });

  it('templateFromProject turns footage into slots, never uploads media', () => {
    const def = templateFromProject(SAMPLE_PROJECT, 'Slots Cut');
    expect(def.ownerName).toBe('Muhammad Aamir');
    expect(JSON.stringify(def)).not.toContain('blob:');
    for (const slot of def.slots) expect(slot.label.length).toBeGreaterThan(0);
  });
});
