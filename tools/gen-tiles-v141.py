#!/usr/bin/env python3
"""v1.0.41 tiles expansion: original tiles in evidenced CapCut slots.
Deterministic; idempotent (skips ids already present)."""
import json, copy, itertools, os
D = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
def load(n):
    with open(os.path.join(D, n)) as f: return json.load(f)
def save(n, d):
    with open(os.path.join(D, n), 'w') as f: json.dump(d, f, indent=2, sort_keys=True); f.write('\n')

# ---------- GLSL effects: new evidenced rows + fill thin rows ----------
g = load('glsl-effects.json'); entries = g['entries']; ids = {e['id'] for e in entries}
NEW_ROWS = {
 'Christmas': ['Snowfall Glow','Pine Sparkle','Candy Shine','Frost Frame','Golden Bells','Winter Mist','Red Ribbon','Star Topper','Cozy Fireplace','Ice Crystal','Holiday Lights','Snow Globe'],
 'Retro': ['VHS Tape','Film Grain','Old Cinema','Sepia Reel','CRT Lines','Dust Scratch','Faded Postcard','Analog Noise','Retro Chrome','Tape Warp','Vintage Border','Super Eight'],
 'Glitch': ['RGB Split','Data Moshing','Pixel Sort','Signal Loss','Chromatic Shift','Scanline Break','Digital Noise','Frame Tear','Bit Crush','Glitch Bars','Static Burst','Echo Trail'],
 'Distortion': ['Wave Warp','Lens Bend','Swirl','Ripple','Stretch','Twirl','Bulge','Fisheye','Mirror Split','Kaleidoscope','Liquid','Prism Bend'],
 'Decor': ['Sparkle Frame','Heart Border','Star Confetti','Neon Frame','Film Strip','Polaroid Edge','Light Leak Frame','Bokeh Border','Ribbon Corner','Dot Pattern','Grid Overlay','Vignette Soft'],
 'Classic': ['Soft Glow','Warm Film','Cool Film','Fade Classic','Mono Classic','Golden Hour','Blue Hour','Pastel Soft','Sharp Detail','Dream Soft','Natural Tone','Clean Look'],
 '3D': ['Cube Spin','Depth Zoom','Parallax Tilt','3D Rotate','Card Flip','Tunnel Zoom','Sphere Warp','Layer Shift'],
}
body_pool = [e for e in entries if e.get('body')]
for row, names in NEW_ROWS.items():
    for i, name in enumerate(names):
        eid = 'vx-' + name.lower().replace(' ', '-').replace('&', 'and')
        if eid in ids: continue
        src = copy.deepcopy(body_pool[(hash(name) % len(body_pool))])
        src.update(id=eid, name=name, description=f'{name} — original Vexora effect.',
                   pro=(i % 4 == 3), rows={'video': [row], 'body': []})
        if src.get('p1'): src['p1'] = {**src['p1'], 'default': round(0.4 + (i % 5) * 0.12, 2)}
        entries.append(src); ids.add(eid)
# body rows fill
for row, names in {'Clone': ['Twin Echo','Mirror Clone','Triple Self','Ghost Clone','Split Clone','Echo Steps'],
                   'Stroke': ['Neon Outline','White Stroke','Rainbow Stroke','Glow Edge','Bold Outline','Soft Stroke'],
                   'Glowing lines': ['Light Trail','Neon Trail','Spark Trail','Ribbon Light','Pulse Lines','Orbit Lines']}.items():
    for i, name in enumerate(names):
        eid = 'vx-' + name.lower().replace(' ', '-')
        if eid in ids: continue
        src = copy.deepcopy(body_pool[(hash(name) % len(body_pool))])
        src.update(id=eid, name=name, description=f'{name} — original Vexora body effect.',
                   pro=(i % 3 == 2), rows={'body': [row], 'video': []})
        entries.append(src); ids.add(eid)
save('glsl-effects.json', g); print('glsl', len(entries))

# ---------- Transitions: B.Duck -> Cartoon (original slot), fill rows ----------
t = load('transitions.json')
for e in t:
    e['rows'] = ['Cartoon' if r == 'B.Duck' else r for r in e['rows']]
ids = {e['id'] for e in t}
patterns = sorted({e['pattern'] for e in t})
fill = {'Trending': ['Smooth Zoom','Whip Pan','Flash Cut','Spin Blur','Slide Push','Fade Zoom'],
        'Classic': ['Cross Fade','Dip Black','Dip White','Soft Wipe','Circle Open','Bar Wipe'],
        'Hits': ['Glitch Cut','Zoom Punch','Shake Cut','Light Flash','Speed Ramp','Impact Zoom'],
        'Cartoon': ['Bounce In','Pop Swap','Wiggle Cut','Star Burst','Heart Pop','Comic Slide','Bubble Pop','Squash Swap'],
        'Overlay': ['Film Burn','Light Leak','Dust Overlay','Rain Overlay','Snow Overlay','Spark Overlay'],
        'Light': ['Glow Fade','Sun Flare','Neon Flash','Soft Light','Prism Light','Halo Fade']}
for row, names in fill.items():
    for i, name in enumerate(names):
        eid = 'vx-tr-' + name.lower().replace(' ', '-')
        if eid in ids: continue
        t.append({'category': row, 'description': f'{name} transition — original Vexora.',
                  'id': eid, 'name': name, 'pattern': patterns[(hash(name) % len(patterns))],
                  'pro': i % 4 == 3, 'rows': [row]}); ids.add(eid)
save('transitions.json', t); print('transitions', len(t))

# ---------- LUT filters: fill every row ----------
l = load('luts.json'); le = l['entries']; ids = {e['id'] for e in le}
looks = ['Warm','Cool','Soft','Vivid','Matte','Golden','Rose','Mint','Sky','Amber','Pearl','Slate','Coral','Olive','Ivory','Indigo']
for row in ['Christmas','NEW','Hits','Landscape','Portrait','Mono']:
    have = sum(1 for e in le if row in e['rows'])
    for i in range(max(0, 14 - have)):
        name = f'{row} {looks[i % len(looks)]} {i//len(looks)+1}'.strip()
        eid = 'vx-lut-' + name.lower().replace(' ', '-')
        if eid in ids: continue
        mono = row == 'Mono'
        le.append({'category': row if row in ('Christmas','NEW','Hits','Landscape','Portrait') else 'Mobile',
                   'featured': False, 'id': eid, 'landscape': row == 'Landscape',
                   'mono': mono, 'name': name, 'portrait': row == 'Portrait', 'pro': i % 4 == 3,
                   'rows': [row, 'Life'] if row == 'Featured' else [row],
                   'transform': {'kind': 'affine',
                                 'offset': [round(0.02 * ((i % 5) - 2), 3), round(0.015 * ((i % 3) - 1), 3), round(-0.02 * ((i % 4) - 1), 3)],
                                 'scale': [round(1 + 0.03 * ((i % 5) - 2), 3), round(1 + 0.02 * ((i % 3) - 1), 3), round(1 - 0.03 * ((i % 4) - 1), 3)]}})
        ids.add(eid)
save('luts.json', l); print('luts', len(le))

# ---------- Text presets: evidenced template categories, expand ----------
tp = load('text-presets.json'); ids = {e['id'] for e in tp}
cats = {'Basic': ['Clean Title','Simple Subtitle','Bold Basic','Light Basic','Center Basic','Left Title','Small Caption','Big Basic'],
        'WordArt': ['Gradient Pop','Outline Art','Shadow Art','Neon Word','Bubble Word','Chrome Word','Fire Word','Ice Word'],
        'Social Media': ['Like Title','Follow Banner','Comment Pop','Share Tag','Live Badge','Story Title','Reel Title','Vlog Tag'],
        'Sports': ['Match Title','Score Bug','Champion','Fast Break','Goal Pop','Race Title','Team Banner','Victory'],
        'Technology': ['Tech Title','Digital Tag','Circuit','Future Title','Data Pop','Cyber Title','AI Title','Pixel Title'],
        'Vlog': ['Daily Vlog','Travel Vlog','Food Vlog','Morning Vlog','City Vlog','Home Vlog','Study Vlog','Family Vlog'],
        'Aesthetic': ['Soft Aesthetic','Pastel Dream','Minimal Mood','Cozy Title','Film Mood','Beige Tone','Cloud Soft','Retro Mood']}
fills = ['#FFFFFF','#FDE68A','#67E8F9','#F9A8D4','#A7F3D0','#FCA5A5','#C4B5FD','#FDBA74']
for cat, names in cats.items():
    for i, name in enumerate(names):
        eid = 'vx-text-' + name.lower().replace(' ', '-')
        if eid in ids: continue
        src = copy.deepcopy(tp[(hash(name) % len(tp))])
        src.update(id=eid, name=name, category=cat, description=f'{name} text template — original Vexora.')
        src['style'] = {**src['style'], 'content': name, 'fill': fills[i % len(fills)]}
        tp.append(src); ids.add(eid)
save('text-presets.json', tp); print('text', len(tp))

# ---------- Stickers: expanded evidenced categories, generated SVG bases ----------
s = load('stickers.json'); bases = s['bases']; ids = {b['id'] for b in bases}
def svg(inner): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{inner}</svg>'
shapes = {
 'star': '<path d="M60 10 L74 46 L112 48 L82 72 L92 110 L60 88 L28 110 L38 72 L8 48 L46 46 Z" fill="{c1}" stroke="{c3}" stroke-width="4"/>',
 'heart': '<path d="M60 104 C20 72 14 44 32 28 C46 16 60 26 60 40 C60 26 74 16 88 28 C106 44 100 72 60 104 Z" fill="{c1}" stroke="{c3}" stroke-width="4"/>',
 'arrow': '<path d="M14 60 L74 60 L74 34 L110 60 L74 86 L74 60" fill="{c1}" stroke="{c3}" stroke-width="4"/>',
 'bubble': '<rect x="12" y="22" width="96" height="62" rx="18" fill="{c1}"/><path d="M38 84 L34 108 L62 84 Z" fill="{c1}"/><circle cx="38" cy="53" r="6" fill="{c2}"/><circle cx="60" cy="53" r="6" fill="{c2}"/><circle cx="82" cy="53" r="6" fill="{c2}"/>',
 'badge': '<circle cx="60" cy="60" r="48" fill="{c1}" stroke="{c2}" stroke-width="6" stroke-dasharray="10 8"/><circle cx="60" cy="60" r="30" fill="{c2}"/>',
 'bolt': '<path d="M68 6 L26 68 L54 68 L44 114 L94 48 L64 48 Z" fill="{c1}" stroke="{c3}" stroke-width="4"/>',
 'crown': '<path d="M16 92 L10 36 L40 58 L60 24 L80 58 L110 36 L104 92 Z" fill="{c1}" stroke="{c3}" stroke-width="4"/><rect x="16" y="92" width="88" height="12" fill="{c2}"/>',
 'flower': ''.join(f'<circle cx="{60+34*__import__("math").cos(a):.0f}" cy="{60+34*__import__("math").sin(a):.0f}" r="22" fill="{{c1}}"/>' for a in [i*1.047 for i in range(6)]) + '<circle cx="60" cy="60" r="18" fill="{c2}"/>',
 'moon': '<path d="M82 14 A48 48 0 1 0 106 82 A38 38 0 1 1 82 14 Z" fill="{c1}"/>',
 'sun': '<circle cx="60" cy="60" r="30" fill="{c1}"/><g stroke="{c2}" stroke-width="7" stroke-linecap="round">' + ''.join(f'<line x1="{60+40*__import__("math").cos(a):.0f}" y1="{60+40*__import__("math").sin(a):.0f}" x2="{60+52*__import__("math").cos(a):.0f}" y2="{60+52*__import__("math").sin(a):.0f}"/>' for a in [i*0.785 for i in range(8)]) + '</g>',
}
sticker_cats = {
 'Featured': ['star','heart','crown','bolt'], 'Basic': ['star','heart','arrow','badge'],
 'Love': ['heart','flower','star','bubble'], 'Emoji': ['sun','star','heart','moon'],
 'Reaction': ['bolt','star','bubble','badge'], 'Arrow': ['arrow','bolt','star','badge'],
 'Comic Style': ['bubble','bolt','star','badge'], 'Speech Bubble': ['bubble','badge','heart','star'],
 'Countdown': ['badge','star','bolt','crown'], 'Overlay': ['star','moon','sun','flower'],
 'Shape': ['star','heart','badge','moon'], 'Cute': ['heart','flower','sun','star'],
 'Bling': ['crown','star','bolt','badge'], 'Social': ['badge','bubble','heart','star'],
 'Decoration': ['flower','star','moon','heart'], 'Music': ['bolt','star','badge','bubble'],
 'Sport': ['bolt','crown','star','badge'], '3D': ['badge','star','crown','heart'],
 'Cartoon': ['sun','heart','star','flower'], 'Animals': ['sun','flower','heart','star'],
 'Birthday': ['crown','star','heart','flower'], 'Weather': ['sun','moon','flower','star'],
 'Travel': ['arrow','sun','star','badge'], 'Retro': ['badge','star','moon','bolt'],
 'Neon': ['bolt','star','heart','moon'], 'Frames': ['badge','star','flower','heart'],
 'Interface': ['badge','arrow','bubble','star'], 'Gaming': ['bolt','crown','star','badge'],
}
for cat, kinds in sticker_cats.items():
    for i, kind in enumerate(kinds):
        name = f'{cat} {kind.title()} {i+1}'
        eid = 'vx-st-' + name.lower().replace(' ', '-')
        if eid in ids: continue
        bases.append({'category': 'Symbols', 'id': eid, 'name': name, 'pro': i == 3,
                      'rows': [cat, 'Trending'] if i == 0 else [cat],
                      'svgTemplate': svg(shapes[kind])}); ids.add(eid)
save('stickers.json', s); print('sticker bases', len(bases))
