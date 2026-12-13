/**
 * v1.0.14 — v17 findings (BUG-CF-170…173).
 * Skills section on the Video Studio page: filter by category chip and
 * by the "Search skills" box; counts are real local use counts.
 */
import { describe, expect, it } from 'vitest';
import {
  SKILL_CATEGORIES,
  VIDEO_SKILLS,
  filterSkills,
  formatSkillCount,
} from '../lib/skills';

describe('v17 skills (CF-171)', () => {
  it('has the six CapCut v17 categories plus All', () => {
    expect(SKILL_CATEGORIES).toEqual(['All', 'Productivity', 'Marketing', 'Education', 'Filmmaking', 'Lifestyle']);
  });

  it('has at least one skill per category', () => {
    for (const c of SKILL_CATEGORIES.slice(1)) {
      expect(VIDEO_SKILLS.some((s) => s.category === c), `no skill for ${c}`).toBe(true);
    }
  });

  it('every skill has a title, description, creator and prompt', () => {
    for (const s of VIDEO_SKILLS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
      expect(s.creator.length).toBeGreaterThan(0);
      expect(s.prompt.length).toBeGreaterThan(0);
    }
  });

  it('skill ids are unique and posters resolve to clip indexes', () => {
    const ids = new Set(VIDEO_SKILLS.map((s) => s.id));
    expect(ids.size).toBe(VIDEO_SKILLS.length);
    for (const s of VIDEO_SKILLS) expect(s.clipIndex).toBeGreaterThanOrEqual(0);
  });

  it('chip "All" shows everything; a category chip narrows to it', () => {
    expect(filterSkills(VIDEO_SKILLS, 'All', '').length).toBe(VIDEO_SKILLS.length);
    const film = filterSkills(VIDEO_SKILLS, 'Filmmaking', '');
    expect(film.length).toBeGreaterThan(0);
    expect(film.every((s) => s.category === 'Filmmaking')).toBe(true);
    expect(filterSkills(VIDEO_SKILLS, 'Marketing', '').length).toBe(1);
  });

  it('search matches title, description and creator (case-insensitive)', () => {
    expect(filterSkills(VIDEO_SKILLS, 'All', 'tarot').map((s) => s.id)).toEqual(['midnight-tarot']);
    expect(filterSkills(VIDEO_SKILLS, 'All', 'TAROT').map((s) => s.id)).toEqual(['midnight-tarot']);
    expect(filterSkills(VIDEO_SKILLS, 'All', 'vexora originals').length).toBe(VIDEO_SKILLS.length);
    expect(filterSkills(VIDEO_SKILLS, 'All', 'zzzzz')).toEqual([]);
  });

  it('chip and search combine', () => {
    expect(filterSkills(VIDEO_SKILLS, 'Filmmaking', 'birthday').map((s) => s.id)).toEqual(['birthday-highway']);
    expect(filterSkills(VIDEO_SKILLS, 'Marketing', 'birthday')).toEqual([]);
  });

  it('formats counts compactly (1.2k)', () => {
    expect(formatSkillCount(0)).toBe('0');
    expect(formatSkillCount(760)).toBe('760');
    expect(formatSkillCount(1200)).toBe('1.2k');
    expect(formatSkillCount(1800)).toBe('1.8k');
    expect(formatSkillCount(1000)).toBe('1k');
  });
});
