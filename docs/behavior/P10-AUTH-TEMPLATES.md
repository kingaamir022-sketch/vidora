# P10 additions — template animations + accounts/subscription/owner (v1.0.25)

User order 2026-12-08 (second addition): templates must carry varied
effects/animations like CapCut's template videos; add login/signup +
subscription like CapCut, her Gmail lifetime Ultra + owner, owner can
grant lifetime Ultra to other emails separately, "jasy capcut ka
orignal owner ky pass hy woh sab bi ho".

## A. Template animations — audit + build

Audit of the 60 templates (149 items): 61 text items had an
animationIn (pop 23, fade 19, rise 14, zoom-in 2, slide-left 2, spin
1), 28 items had a loop motion. Missing vs CapCut template behaviour:
no animationOut anywhere, no transitions, no effects, backgrounds and
media slots flat/static, sticker/shape items mostly flat, little
variety (3 kinds dominate).

Build (`src/lib/templates.ts`, deterministic original palettes):
- Text: keep authored animationIn; fill missing In from a varied
  palette incl. per-letter kinds; every text gets an animationOut;
  alternate items get a loop motion.
- Sticker/shape: In (pop/bounce/spin/zoom-in…), Out, loop motion.
- Background: slow zoom keyframes (Ken Burns) + fade In.
- Media slots: varied transitionIn (fade/slide/zoom/wipe/flash…),
  animationIn, slow scale keyframes.
- One GLSL effect segment (star-burst / sparkle-dust / light-sweep /
  glow-halo / warm-glow / ripple-pond by template) over the first
  video clip, so the effect actually renders in preview and export
  through the shared renderer.
All content original; CapCut template videos themselves are not
copied. Exact per-template CapCut motion was never observed — variety
and baked-in animation behaviour match the documented template flow.

## B. Accounts / subscription / owner — design under hard constraints

Budget zero, no rented server, no paid service. Therefore:
- Accounts are LOCAL to this PC/browser (localStorage). Passwords are
  stored salted + SHA-256 hashed, never plain. Session persists.
- Plans Free / Pro / Ultra. Pro content can be previewed/applied by
  anyone (like CapCut); exporting a project that uses Pro content
  requires Pro/Ultra — Free sees the upgrade prompt at export.
- OWNER: kingaamir022@gmail.com is hardcoded lifetime Ultra + owner.
  Signing up/logging in with that email always has Ultra + the owner
  panel, no key, never expires, cannot be downgraded.
- Owner panel (owner only): grant Pro/Ultra, lifetime or timed days,
  to any email by generating an HMAC-signed, email-bound access key;
  grants made on this PC are listed. The other person signs up with
  that email on their PC and enters the key to activate.
- Honest limits, stated in UI + docs: no server means accounts do not
  sync across devices; a grant cannot be revoked cross-PC; the HMAC
  secret ships in the app (PageCommand-style), so keys resist casual
  editing/tampering and wrong-email use, not someone reading the app
  code. Forgot-password recovery is impossible without a server —
  the dialog says so.
- UI placement: Dashboard sidebar Sign in / Join Pro slot (already
  CapCut's slot) opens the account dialog; signed-in state shows
  email + plan badge there. Editor export shows the upgrade prompt.

Evidence note: CapCut desktop login/subscription screens were not in
alison's screenshots/videos; placement follows the already-observed
sidebar Sign in / Join Pro slot and CapCut Web's account/plan flow
shape. Branding/content Vidora-original.
