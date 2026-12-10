# P11 — Template videos + owner-uploaded templates (v1.0.27)

User order 2026-12-10 (Templates screenshot from her PC): make templates
like CapCut's — CapCut templates contain videos; make same-type videos
in Vexora and upload them on the owner account.

Evidence: CapCut Desktop #05 (portrait video cards, usage + clip count,
Featured), #06 (hover enlarged preview, title/duration/clips/star,
Use template / Edit more), #29 (editor Templates panel portrait card).

## Built
- Animated canvas video-style preview per card (original procedural
  scenes, slow zoom/pan, second-scene transition, title/subtitle In +
  Loop feel, sticker/shape pop + float, sparkles, owner credit).
  On-screen only (IntersectionObserver), reduced-motion static frame.
  No binary video files — text-pushable code only.
- Built-in templates seeded as published by owner Muhammad Aamir.
- Owner upload flow on the Templates page (owner sign-in required):
  current project → template definition; footage becomes slots.
- Drive template registry (same pattern as grants): registry JSON with
  hashed owner email only; installs read it via configured URL.

## Honest limits
- The app cannot write to Google Drive by itself (needs the owner's
  Google sign-in). Publishing therefore saves locally first, labelled
  "Local only", and produces the registry JSON for the owner to paste
  into the Drive file. Only a verified writer success is labelled
  Drive-published (unit-tested with a mock writer; live Drive write
  not verified in this environment).
- Other users see owner uploads once the registry URL is configured
  on their install; there is no rented server yet (zero budget).
- Previews are original procedural scenes, not real footage — same
  slot/composition/flow as CapCut, our own content.
