# N-TEMPLATES — Original template library (60 templates)
- **Phase:** 3 → 5 (data files since Phase 3; 46 templates since v1.0.14; Phase 5 grows them to 60)
- **Reference behaviour:** The reference has templates at home and inside the editor: a search bar, filters (Orientation/Clips/Duration), category chips (For you, Pro, Daily life, Selfie, Velocity, AI, Lyrics, Relationship, Friendship, Family, Meme, School life, Travel, Anniversary, Fashion, Sports, Motivation), vertical cards with views + clip count + name + Featured badges, and a preview popup with duration, clip count, favourite star, "Use template" + "Edit more" (desktop screenshots 05, 06, 29). Template NAMES and thumbnails shown are CapCut content — all 60 Vidora template names, layouts and placeholder content are ORIGINAL. [ASSUMED] Vidora's Templates tab lists its 60 templates with search + nav rows (For you + 21 rows) + cards (duration + item count + an SVG layout thumbnail); "Use template" creates a new project from the template; media slots are named pickers in the expanded template card — the reference's exact slot behaviour was never observed. The 12 row-less templates (all 6 Outro + 6 Promo) now have rows (Outro/Promo nav rows added in v1.0.20); zero templates have empty rows.
- **Where it lives:** Catalog in `src/data/templates.json` (60 entries; each template is data: ratio, duration, items — text/sticker/shape/background clips + named media slots); panel in `src/components/TemplatesPanel.tsx`; `applyTemplate(project, templateId)` builds tracks + clips (pure, in `src/lib/templates.ts`); store action `useTemplate` in `src/store/projectStore.ts`.

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Text input | Search templates | — | — | empty | — | Substring on name/category |
| List | Rows | — | — | For you | — | For you, Pro, Daily life, Selfie, Velocity, AI, Lyrics, Meme, School life, Travel, Anniversary, Fashion, Sports, Motivation, Intro, Outro, Promo, Gaming, Fitness, Business, Christmas, Celebration |
| Cards | Template cards (60) | — | — | — | — | SVG layout thumbnail, duration, item count; "Use template" button; card expands to show slot pickers |
| Note | Media slots | — | — | — | — | 25 templates have 1 slot each; pickers live in the expanded card (video/image/gif + Import) |

## Interactions
Open the Templates tab, search or pick a row, click a template card to expand it (slot pickers appear if it has slots), pick media per slot if wanted, click "Use template" — a new project opens with the template's clips on the timeline. All template clips are normal clips afterwards (editable, undoable, autosaved).

## States
A template with no media slots opens ready to preview. A slot with no media shows its label on the canvas ("▶ `<label>`"). Filling a slot replaces the placeholder with the chosen clip, keeping its position/duration (video is capped at min(slot, media duration); image/gif take the slot duration).

## Result
60 original templates, each a complete starter project (ratio, duration, text/sticker/shape/background clips, named slots), all stored as data — no reference template content is copied.

## Edge cases
Using a template never overwrites the current project — it always creates a new one (the dashboard's autosave keeps the old project). A template's ratio sets the new project's ratio.

## Evidence
`src/data/templates.json` (60 entries), `src/components/TemplatesPanel.tsx` · Audit: `audit/phase5/N-TEMPLATES/` (count, every template builds a valid project, a slot fills)

## Status
MATCH
