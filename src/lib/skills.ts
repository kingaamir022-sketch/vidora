/**
 * Video Studio skills (v1.0.14, BUG-CF-171 — CapCut v17).
 *
 * CapCut's Video Studio page has a "Skills | Inspiration" section: category
 * chips (All / Productivity / Marketing / Education / Filmmaking /
 * Lifestyle), a "Search skills" box, skill cards (image, title, description,
 * creator, use count) and a dark detail overlay with "Use skill", prev/next
 * chevrons and an error state with Retry.
 *
 * All skills below are Vexora Originals — original titles, descriptions and
 * creator names (CapCut's skill names and creators are NOT copied). Use
 * counts are REAL local counts (localStorage, starting at 0) — never
 * invented, same rule as the Templates page.
 */

export type SkillCategory = 'Productivity' | 'Marketing' | 'Education' | 'Filmmaking' | 'Lifestyle';

export interface VideoSkill {
  id: string;
  title: string;
  description: string;
  creator: string;
  category: SkillCategory;
  /** Index into the AI_CLIPS poster list (wraps). */
  clipIndex: number;
  /** Prompt used when the user presses "Use skill". */
  prompt: string;
}

export const SKILL_CATEGORIES = ['All', 'Productivity', 'Marketing', 'Education', 'Filmmaking', 'Lifestyle'] as const;

export const VIDEO_SKILLS: VideoSkill[] = [
  {
    id: 'midnight-tarot',
    title: 'Midnight tarot reading',
    description: 'A mystical card reveal under starlight, one card at a time.',
    creator: 'Vexora Originals',
    category: 'Lifestyle',
    clipIndex: 0,
    prompt: 'A mystical tarot card reveal under starlight',
  },
  {
    id: 'velvet-stage',
    title: 'Velvet stage trio',
    description: 'Three performers, one spotlight, a stage that glows.',
    creator: 'Vexora Originals',
    category: 'Filmmaking',
    clipIndex: 1,
    prompt: 'Three performers on a glowing stage under one spotlight',
  },
  {
    id: 'holiday-stocking',
    title: 'Endless holiday stocking',
    description: 'A stocking that keeps giving, gift after gift.',
    creator: 'Vexora Originals',
    category: 'Lifestyle',
    clipIndex: 2,
    prompt: 'A holiday stocking that keeps producing gifts',
  },
  {
    id: 'winter-postcard',
    title: 'Silent winter postcard',
    description: 'A quiet snowy scene with gentle falling snow.',
    creator: 'Vexora Originals',
    category: 'Lifestyle',
    clipIndex: 3,
    prompt: 'A quiet snowy scene with gentle falling snow',
  },
  {
    id: 'harbour-goodbye',
    title: 'Harbour goodbye',
    description: 'A seaside farewell that turns into a new beginning.',
    creator: 'Vexora Originals',
    category: 'Filmmaking',
    clipIndex: 4,
    prompt: 'A seaside farewell at a harbour at golden hour',
  },
  {
    id: 'birthday-highway',
    title: 'Birthday highway film',
    description: 'A road-trip birthday told in golden light.',
    creator: 'Vexora Originals',
    category: 'Filmmaking',
    clipIndex: 5,
    prompt: 'A road-trip birthday film in golden light',
  },
  {
    id: 'product-30s',
    title: 'Product launch in 30 seconds',
    description: 'A punchy product reveal made for social feeds.',
    creator: 'Vexora Originals',
    category: 'Marketing',
    clipIndex: 6,
    prompt: 'A punchy 30-second product launch video',
  },
  {
    id: 'explain-simply',
    title: 'Explain it simply',
    description: 'A clear explainer with friendly motion graphics.',
    creator: 'Vexora Originals',
    category: 'Education',
    clipIndex: 7,
    prompt: 'A clear explainer video with friendly motion graphics',
  },
  {
    id: 'focus-ritual',
    title: 'Focus timer ritual',
    description: 'A calm focus scene for deep work sessions.',
    creator: 'Vexora Originals',
    category: 'Productivity',
    clipIndex: 8,
    prompt: 'A calm focus scene for a deep work session',
  },
];

export function filterSkills(skills: VideoSkill[], chip: string, query: string): VideoSkill[] {
  const q = query.trim().toLowerCase();
  return skills.filter((s) => {
    if (chip !== 'All' && s.category !== chip) return false;
    if (!q) return true;
    return `${s.title} ${s.description} ${s.creator}`.toLowerCase().includes(q);
  });
}

/** Compact count ("1.2k") for display; the underlying count is real. */
export function formatSkillCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

const USES_KEY = 'vidora.skillUses.v1';

export function readSkillUses(): Record<string, number> {
  try {
    const raw = localStorage.getItem(USES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function recordSkillUse(uses: Record<string, number>, id: string): Record<string, number> {
  const next = { ...uses, [id]: (uses[id] ?? 0) + 1 };
  try {
    localStorage.setItem(USES_KEY, JSON.stringify(next));
  } catch {
    /* session-only */
  }
  return next;
}
