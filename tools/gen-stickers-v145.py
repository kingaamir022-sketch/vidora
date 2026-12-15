#!/usr/bin/env python3
"""v1.0.45 sticker artwork round (tiles audit 2026-12-14).

Problem: the 112 `vx-st-*` bases shared only 10 flat single-colour
templates (star/heart/arrow/...) and every thin rail row held just
4 bases x 8 palettes, so a category view showed the same purple
shape recolored. CapCut's grid is many distinct detailed artworks
with a varied palette per tile.

Fix, all ORIGINAL procedural SVG (no copied/branded artwork):
- every `vx-st-*` base keeps its id/name/rows/pro but gets a new
  distinct, detailed, multi-colour template from the themed motif
  pool of its row (faces, animals, food, objects, badges, frames);
- thin rows are topped up to 10 bases with NEW ids
  (`vx-st145-<row>-<motif>-<n>`), each a distinct motif, so a
  category view opens with 10 different artworks before any
  palette repeat. Existing ids are never removed or renamed
  (projects reference sticker ids; clips also store their own SVG).
- templates keep the {c1}/{c2}/{c3} palette placeholders; the panel
  rotates palettes across neighbouring tiles and stickers.ts adds a
  seeded accessory overlay per palette variant, so no two tiles in
  a view are the same picture.

Deterministic + idempotent: re-running produces byte-identical JSON.
"""
import hashlib
import json
import math
import os
import random

D = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
PATH = os.path.join(D, 'stickers.json')
W = '#FFFFFF'
K = '#18181B'  # ink


def rng_for(seed):
    return random.Random(int(hashlib.sha256(seed.encode()).hexdigest()[:12], 16))


def svg(inner):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{inner}</svg>'


def sparkle(x, y, s, fill):
    return (f'<path d="M{x} {y-s} Q{x+s*0.18:.0f} {y-s*0.18:.0f} {x+s} {y} '
            f'Q{x+s*0.18:.0f} {y+s*0.18:.0f} {x} {y+s} '
            f'Q{x-s*0.18:.0f} {y+s*0.18:.0f} {x-s} {y} '
            f'Q{x-s*0.18:.0f} {y-s*0.18:.0f} {x} {y-s} Z" fill="{fill}"/>')


def heart_path(cx, cy, s, fill, extra=''):
    return (f'<path d="M{cx} {cy+s*0.85:.0f} C{cx-s*1.05:.0f} {cy+s*0.25:.0f} '
            f'{cx-s*0.95:.0f} {cy-s*0.55:.0f} {cx-s*0.45:.0f} {cy-s*0.8:.0f} '
            f'C{cx-s*0.15:.0f} {cy-s*0.95:.0f} {cx} {cy-s*0.6:.0f} {cx} {cy-s*0.35:.0f} '
            f'C{cx} {cy-s*0.6:.0f} {cx+s*0.15:.0f} {cy-s*0.95:.0f} {cx+s*0.45:.0f} {cy-s*0.8:.0f} '
            f'C{cx+s*0.95:.0f} {cy-s*0.55:.0f} {cx+s*1.05:.0f} {cy+s*0.25:.0f} {cx} {cy+s*0.85:.0f} Z" '
            f'fill="{fill}" {extra}/>')


def star_path(cx, cy, r, fill, extra='', points=5, inner=0.48, rot=-90):
    pts = []
    for i in range(points * 2):
        rad = r if i % 2 == 0 else r * inner
        a = math.radians(rot + i * 180 / points)
        pts.append(f'{cx + rad * math.cos(a):.0f} {cy + rad * math.sin(a):.0f}')
    return f'<path d="M{" L".join(pts)} Z" fill="{fill}" {extra}/>'


def text_el(word, x, y, size, fill, weight=800, spacing=1):
    # Dark outline keeps white words readable on the Mono palette.
    return (f'<text x="{x}" y="{y}" font-family="Arial, sans-serif" font-size="{size}" '
            f'font-weight="{weight}" letter-spacing="{spacing}" fill="{fill}" '
            f'stroke="{{c3}}" stroke-width="3" paint-order="stroke" '
            f'text-anchor="middle">{word}</text>')


# ---------------------------------------------------------------- motifs
# Each motif: fn(rng) -> inner SVG. Main colour {c1}, accent {c2},
# deep {c3}, plus white/ink detail. White outline = sticker look.
def m_face(r, eyes='dot', mouth='smile', extra=''):
    eye = {
        'dot': f'<circle cx="44" cy="52" r="5" fill="{K}"/><circle cx="76" cy="52" r="5" fill="{K}"/>',
        'wink': f'<circle cx="44" cy="52" r="5" fill="{K}"/><path d="M68 52 Q76 45 84 52" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>',
        'heart': heart_path(44, 52, 11, '{c3}') + heart_path(76, 52, 11, '{c3}'),
        'star': star_path(44, 52, 11, '{c3}') + star_path(76, 52, 11, '{c3}'),
        'happy': f'<path d="M36 54 Q44 44 52 54" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/><path d="M68 54 Q76 44 84 54" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>',
        'sleepy': f'<path d="M36 52 Q44 58 52 52" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/><path d="M68 52 Q76 58 84 52" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>',
    }[eyes]
    mo = {
        'smile': f'<path d="M42 72 Q60 90 78 72" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>',
        'grin': f'<path d="M40 70 Q60 96 80 70 Q60 80 40 70 Z" fill="{K}"/><path d="M46 74 Q60 82 74 74 L72 80 Q60 86 48 80 Z" fill="{W}"/>',
        'wow': f'<ellipse cx="60" cy="78" rx="9" ry="12" fill="{K}"/><ellipse cx="60" cy="84" rx="5" ry="4" fill="{{c2}}"/>',
        'cat': f'<path d="M60 74 Q52 82 44 76 M60 74 Q68 82 76 76" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>',
        'flat': f'<path d="M48 78 H72" stroke="{K}" stroke-width="5" stroke-linecap="round"/>',
    }[mouth]
    cheeks = f'<circle cx="34" cy="68" r="7" fill="{{c2}}" opacity="0.75"/><circle cx="86" cy="68" r="7" fill="{{c2}}" opacity="0.75"/>'
    return (f'<circle cx="60" cy="60" r="47" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'{cheeks}{eye}{mo}{extra}')


def m_cat(r):
    return (f'<path d="M28 44 L22 14 L52 30 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M92 44 L98 14 L68 30 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M31 38 L28 22 L44 31 Z" fill="{{c2}}"/><path d="M89 38 L92 22 L76 31 Z" fill="{{c2}}"/>'
            f'<ellipse cx="60" cy="66" rx="42" ry="38" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="44" cy="62" r="5" fill="{K}"/><circle cx="76" cy="62" r="5" fill="{K}"/>'
            f'<path d="M55 74 H65 L60 80 Z" fill="{{c3}}"/>'
            f'<path d="M60 80 Q52 88 44 82 M60 80 Q68 88 76 82" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            f'<path d="M14 70 H34 M16 82 L34 78 M106 70 H86 M104 82 L86 78" stroke="{K}" stroke-width="3" stroke-linecap="round"/>')


def m_dog(r):
    return (f'<ellipse cx="26" cy="52" rx="14" ry="26" fill="{{c3}}" transform="rotate(14 26 52)"/>'
            f'<ellipse cx="94" cy="52" rx="14" ry="26" fill="{{c3}}" transform="rotate(-14 94 52)"/>'
            f'<ellipse cx="60" cy="62" rx="40" ry="40" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="80" rx="20" ry="15" fill="{W}"/>'
            f'<circle cx="44" cy="56" r="5" fill="{K}"/><circle cx="76" cy="56" r="5" fill="{K}"/>'
            f'<ellipse cx="60" cy="74" rx="8" ry="6" fill="{K}"/>'
            f'<path d="M60 80 V86 M60 86 Q52 92 46 87 M60 86 Q68 92 74 87" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            f'<circle cx="86" cy="38" r="10" fill="{{c2}}"/>')


def m_bunny(r):
    return (f'<ellipse cx="42" cy="26" rx="11" ry="24" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="78" cy="26" rx="11" ry="24" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="42" cy="28" rx="5" ry="15" fill="{{c2}}"/><ellipse cx="78" cy="28" rx="5" ry="15" fill="{{c2}}"/>'
            f'<circle cx="60" cy="74" r="36" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="47" cy="70" r="4.5" fill="{K}"/><circle cx="73" cy="70" r="4.5" fill="{K}"/>'
            f'<path d="M56 80 H64 L60 85 Z" fill="{{c3}}"/>'
            f'<rect x="55" y="88" width="10" height="9" rx="2" fill="{W}" stroke="{K}" stroke-width="2"/>'
            f'<circle cx="38" cy="82" r="6" fill="{{c2}}" opacity="0.8"/><circle cx="82" cy="82" r="6" fill="{{c2}}" opacity="0.8"/>')


def m_bear(r):
    return (f'<circle cx="32" cy="34" r="15" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="88" cy="34" r="15" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="32" cy="34" r="7" fill="{{c2}}"/><circle cx="88" cy="34" r="7" fill="{{c2}}"/>'
            f'<circle cx="60" cy="64" r="42" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="80" rx="18" ry="13" fill="{{c2}}"/>'
            f'<circle cx="45" cy="58" r="5" fill="{K}"/><circle cx="75" cy="58" r="5" fill="{K}"/>'
            f'<ellipse cx="60" cy="74" rx="7" ry="5" fill="{K}"/>'
            f'<path d="M60 79 V84 M60 84 Q53 89 48 85 M60 84 Q67 89 72 85" fill="none" stroke="{K}" stroke-width="3.5" stroke-linecap="round"/>')


def m_frog(r):
    return (f'<circle cx="38" cy="34" r="14" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="82" cy="34" r="14" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="38" cy="34" r="8" fill="{W}"/><circle cx="82" cy="34" r="8" fill="{W}"/>'
            f'<circle cx="38" cy="35" r="4" fill="{K}"/><circle cx="82" cy="35" r="4" fill="{K}"/>'
            f'<ellipse cx="60" cy="72" rx="44" ry="34" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M34 72 Q60 94 86 72" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>'
            f'<circle cx="30" cy="80" r="7" fill="{{c2}}" opacity="0.8"/><circle cx="90" cy="80" r="7" fill="{{c2}}" opacity="0.8"/>')


def m_chick(r):
    return (f'<path d="M52 22 Q56 8 66 12 Q60 20 62 26" fill="none" stroke="{{c3}}" stroke-width="5" stroke-linecap="round"/>'
            f'<circle cx="60" cy="66" r="42" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="84" rx="22" ry="16" fill="{{c2}}"/>'
            f'<circle cx="45" cy="58" r="5" fill="{K}"/><circle cx="75" cy="58" r="5" fill="{K}"/>'
            f'<path d="M50 68 H70 L60 79 Z" fill="{{c3}}"/>'
            f'<circle cx="34" cy="70" r="6" fill="{{c2}}"/><circle cx="86" cy="70" r="6" fill="{{c2}}"/>')


def m_owl(r):
    return (f'<path d="M26 30 L40 44 M94 30 L80 44" stroke="{{c3}}" stroke-width="9" stroke-linecap="round"/>'
            f'<ellipse cx="60" cy="64" rx="40" ry="44" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="84" rx="22" ry="20" fill="{{c2}}"/>'
            f'<circle cx="44" cy="54" r="13" fill="{W}"/><circle cx="76" cy="54" r="13" fill="{W}"/>'
            f'<circle cx="44" cy="55" r="6" fill="{K}"/><circle cx="76" cy="55" r="6" fill="{K}"/>'
            f'<path d="M54 66 H66 L60 74 Z" fill="{{c3}}"/>'
            f'<path d="M44 92 Q52 86 60 92 Q68 86 76 92" fill="none" stroke="{{c3}}" stroke-width="3.5" stroke-linecap="round"/>')


def m_penguin(r):
    return (f'<ellipse cx="60" cy="62" rx="38" ry="46" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="76" rx="24" ry="30" fill="{W}"/>'
            f'<circle cx="46" cy="44" r="4.5" fill="{W}"/><circle cx="74" cy="44" r="4.5" fill="{W}"/>'
            f'<circle cx="46" cy="45" r="2.4" fill="{K}"/><circle cx="74" cy="45" r="2.4" fill="{K}"/>'
            f'<path d="M52 54 H68 L60 62 Z" fill="{{c1}}"/>'
            f'<path d="M24 66 Q12 80 22 92 Q30 80 30 68 Z" fill="{{c3}}"/><path d="M96 66 Q108 80 98 92 Q90 80 90 68 Z" fill="{{c3}}"/>'
            f'<ellipse cx="46" cy="110" rx="10" ry="5" fill="{{c1}}"/><ellipse cx="74" cy="110" rx="10" ry="5" fill="{{c1}}"/>')


def m_heart(r):
    return (heart_path(60, 62, 46, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"')
            + f'<ellipse cx="42" cy="42" rx="10" ry="6" fill="{W}" opacity="0.55" transform="rotate(-24 42 42)"/>'
            + heart_path(92, 30, 13, '{c2}') + heart_path(26, 88, 10, '{c3}'))


def m_hearts(r):
    return (heart_path(46, 58, 34, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"')
            + heart_path(82, 76, 26, '{c2}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"')
            + heart_path(88, 30, 15, '{c3}') + sparkle(24, 26, 9, '{c2}'))


def m_heart_wings(r):
    wing = ('<path d="M34 58 Q6 44 8 24 Q24 30 30 22 Q34 36 42 40 Q32 46 40 54 Q34 60 34 58 Z" fill="{c2}"/>'
            '<path d="M86 58 Q114 44 112 24 Q96 30 90 22 Q86 36 78 40 Q88 46 80 54 Q86 60 86 58 Z" fill="{c2}"/>')
    return wing + heart_path(60, 64, 36, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"')


def m_star(r):
    return (star_path(60, 62, 48, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"')
            + f'<circle cx="50" cy="58" r="4" fill="{K}"/><circle cx="70" cy="58" r="4" fill="{K}"/>'
            + f'<path d="M50 70 Q60 79 70 70" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            + sparkle(98, 24, 10, '{c2}') + sparkle(20, 92, 8, '{c3}'))


def m_sparkles(r):
    return (sparkle(52, 58, 38, '{c1}') + sparkle(88, 34, 18, '{c2}')
            + sparkle(90, 86, 13, '{c3}') + sparkle(24, 92, 11, '{c2}')
            + f'<circle cx="26" cy="30" r="5" fill="{{c3}}"/><circle cx="104" cy="62" r="4" fill="{{c1}}"/>')


def m_crown(r):
    return (f'<path d="M16 88 L10 34 L42 58 L60 22 L78 58 L110 34 L104 88 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<rect x="16" y="88" width="88" height="14" rx="5" fill="{{c3}}"/>'
            f'<circle cx="10" cy="30" r="7" fill="{{c2}}"/><circle cx="60" cy="18" r="8" fill="{{c2}}"/><circle cx="110" cy="30" r="7" fill="{{c2}}"/>'
            + heart_path(60, 70, 13, '{c2}')
            + f'<circle cx="34" cy="76" r="5" fill="{W}"/><circle cx="86" cy="76" r="5" fill="{W}"/>')


def m_gem(r):
    return (f'<path d="M34 26 H86 L106 52 L60 104 L14 52 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M14 52 H106 M34 26 L46 52 L60 104 M86 26 L74 52 L60 104 M46 52 H74" fill="none" stroke="{W}" stroke-width="3" opacity="0.65"/>'
            f'<path d="M34 26 L46 52 H74 L86 26" fill="{{c2}}" opacity="0.55"/>'
            + sparkle(96, 22, 10, '{c2}') + sparkle(22, 84, 8, '{c3}'))


def m_bolt(r):
    return (f'<path d="M70 6 L24 70 L52 70 L42 114 L98 46 L66 46 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M70 6 L24 70 L40 70 L76 22 Z" fill="{{c2}}" opacity="0.6"/>'
            + sparkle(98, 92, 10, '{c2}') + sparkle(20, 26, 8, '{c3}'))


def m_rainbow(r):
    arcs = ''.join(
        f'<path d="M{14+i*11} 92 A{46-i*11} {46-i*11} 0 0 1 {106-i*11} 92" fill="none" stroke="{c}" stroke-width="11"/>'
        for i, c in enumerate(['{c1}', '{c2}', '{c3}']))
    cloud = (f'<g fill="{W}"><circle cx="22" cy="92" r="14"/><circle cx="38" cy="86" r="12"/>'
             f'<circle cx="98" cy="92" r="14"/><circle cx="82" cy="86" r="12"/>'
             f'<rect x="10" y="88" width="100" height="16" rx="8"/></g>')
    return arcs + cloud + sparkle(60, 22, 10, '{c2}')


def m_cloud(r):
    return (f'<g fill="{{c1}}" stroke="{W}" stroke-width="5"><circle cx="42" cy="72" r="24"/>'
            f'<circle cx="70" cy="58" r="28"/><circle cx="90" cy="76" r="18"/>'
            f'<rect x="24" y="70" width="82" height="26" rx="13"/></g>'
            f'<circle cx="52" cy="70" r="4" fill="{K}"/><circle cx="76" cy="70" r="4" fill="{K}"/>'
            f'<path d="M56 80 Q64 87 72 80" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            f'<circle cx="42" cy="79" r="6" fill="{{c2}}"/><circle cx="86" cy="79" r="6" fill="{{c2}}"/>')


def m_sun(r):
    rays = ''.join(
        f'<line x1="{60+40*math.cos(a):.0f}" y1="{60+40*math.sin(a):.0f}" '
        f'x2="{60+54*math.cos(a):.0f}" y2="{60+54*math.sin(a):.0f}"/>'
        for a in [i * math.pi / 4 + 0.2 for i in range(8)])
    return (f'<g stroke="{{c2}}" stroke-width="8" stroke-linecap="round">{rays}</g>'
            f'<circle cx="60" cy="60" r="34" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="48" cy="56" r="4" fill="{K}"/><circle cx="72" cy="56" r="4" fill="{K}"/>'
            f'<path d="M48 68 Q60 79 72 68" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            f'<circle cx="40" cy="66" r="6" fill="{{c3}}" opacity="0.55"/><circle cx="80" cy="66" r="6" fill="{{c3}}" opacity="0.55"/>')


def m_moon(r):
    return (f'<path d="M84 12 A50 50 0 1 0 108 84 A40 40 0 1 1 84 12 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            + star_path(88, 34, 13, '{c2}') + star_path(102, 66, 9, '{c3}')
            + f'<circle cx="44" cy="52" r="4" fill="{K}"/>'
            + f'<path d="M36 68 Q44 74 52 68" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>')


def m_snowflake(r):
    arms = ''
    for i in range(6):
        a = math.radians(i * 60)
        x, y = 60 + 46 * math.cos(a), 60 + 46 * math.sin(a)
        arms += f'<line x1="60" y1="60" x2="{x:.0f}" y2="{y:.0f}"/>'
        for s in (-1, 1):
            b = a + s * 0.7
            bx, by = 60 + 30 * math.cos(a), 60 + 30 * math.sin(a)
            arms += f'<line x1="{bx:.0f}" y1="{by:.0f}" x2="{bx+16*math.cos(b):.0f}" y2="{by+16*math.sin(b):.0f}"/>'
    return (f'<g stroke="{{c1}}" stroke-width="7" stroke-linecap="round">{arms}</g>'
            f'<circle cx="60" cy="60" r="10" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            + sparkle(102, 20, 8, '{c2}') + sparkle(18, 100, 8, '{c3}'))


def m_flower(r):
    petals = ''.join(
        f'<circle cx="{60+30*math.cos(a):.0f}" cy="{56+30*math.sin(a):.0f}" r="21" fill="{{c1}}" stroke="{W}" stroke-width="4"/>'
        for a in [i * math.pi / 3 + 0.3 for i in range(6)])
    return (f'<path d="M60 84 Q56 102 60 112" fill="none" stroke="{{c3}}" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M60 98 Q42 92 38 78 Q54 80 60 92 Z" fill="{{c3}}"/>'
            + petals
            + f'<circle cx="60" cy="56" r="17" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            + f'<circle cx="54" cy="53" r="3" fill="{K}"/><circle cx="66" cy="53" r="3" fill="{K}"/>'
            + f'<path d="M53 61 Q60 67 67 61" fill="none" stroke="{K}" stroke-width="3.5" stroke-linecap="round"/>')


def m_tulip(r):
    return (f'<path d="M60 74 V110" stroke="{{c3}}" stroke-width="7" stroke-linecap="round"/>'
            f'<path d="M60 96 Q38 92 34 70 Q54 76 60 90 Z" fill="{{c3}}"/>'
            f'<path d="M60 100 Q84 96 88 74 Q66 80 60 94 Z" fill="{{c3}}" opacity="0.8"/>'
            f'<path d="M36 26 Q44 40 52 30 Q56 44 60 32 Q64 44 68 30 Q76 40 84 26 '
            f'Q88 62 60 74 Q32 62 36 26 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M48 36 Q50 56 56 68 M72 36 Q70 56 64 68" fill="none" stroke="{{c2}}" stroke-width="4"/>')


def m_leaf(r):
    return (f'<path d="M96 20 Q30 26 22 84 Q20 102 34 100 Q92 92 96 20 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M30 94 Q58 58 90 28" fill="none" stroke="{{c2}}" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M48 74 H66 M60 58 H78 M72 44 H86" stroke="{{c2}}" stroke-width="4" stroke-linecap="round"/>'
            + sparkle(24, 24, 9, '{c2}'))


def m_mushroom(r):
    return (f'<path d="M16 58 A44 40 0 0 1 104 58 Q60 70 16 58 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="42" cy="42" r="9" fill="{W}"/><circle cx="72" cy="34" r="7" fill="{W}"/><circle cx="86" cy="50" r="6" fill="{{c2}}"/>'
            f'<path d="M44 64 H76 L82 104 Q60 112 38 104 Z" fill="{{c2}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="52" cy="82" r="4" fill="{K}"/><circle cx="68" cy="82" r="4" fill="{K}"/>'
            f'<path d="M53 92 Q60 98 67 92" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>')


def m_cactus(r):
    return (f'<rect x="48" y="24" width="26" height="84" rx="13" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M48 56 H34 A10 10 0 0 1 24 46 V36" fill="none" stroke="{{c1}}" stroke-width="15" stroke-linecap="round"/>'
            f'<path d="M74 68 H88 A10 10 0 0 0 98 58 V48" fill="none" stroke="{{c1}}" stroke-width="15" stroke-linecap="round"/>'
            + flower_mini(61, 18, '{c2}')
            + f'<circle cx="55" cy="52" r="3.5" fill="{K}"/><circle cx="68" cy="52" r="3.5" fill="{K}"/>'
            + f'<path d="M55 62 Q61 68 68 62" fill="none" stroke="{K}" stroke-width="3.5" stroke-linecap="round"/>')


def flower_mini(cx, cy, fill):
    return ''.join(
        f'<circle cx="{cx+8*math.cos(a):.0f}" cy="{cy+8*math.sin(a):.0f}" r="6" fill="{fill}"/>'
        for a in [i * math.pi / 2.5 for i in range(5)]) + f'<circle cx="{cx}" cy="{cy}" r="4" fill="{W}"/>'


def m_balloon(r):
    return (f'<ellipse cx="60" cy="46" rx="36" ry="40" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M34 22 A36 40 0 0 1 60 6 L60 86 A36 40 0 0 1 34 22 Z" fill="{{c2}}" opacity="0.55"/>'
            f'<path d="M54 86 H66 L60 96 Z" fill="{{c3}}"/>'
            f'<path d="M60 96 Q50 104 60 110 Q70 114 62 118" fill="none" stroke="{K}" stroke-width="3.5"/>'
            + sparkle(96, 30, 9, '{c2}') + heart_path(24, 84, 10, '{c3}'))


def m_gift(r):
    return (f'<rect x="22" y="52" width="76" height="56" rx="6" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="16" y="36" width="88" height="20" rx="6" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="52" y="36" width="16" height="72" fill="{{c2}}"/>'
            f'<ellipse cx="42" cy="26" rx="16" ry="10" fill="none" stroke="{{c2}}" stroke-width="7" transform="rotate(-24 42 26)"/>'
            f'<ellipse cx="78" cy="26" rx="16" ry="10" fill="none" stroke="{{c2}}" stroke-width="7" transform="rotate(24 78 26)"/>'
            + sparkle(104, 78, 9, '{c2}'))


def m_party(r):
    confetti = ''.join(
        f'<rect x="{x}" y="{y}" width="9" height="5" rx="2" fill="{c}" transform="rotate({rot} {x} {y})"/>'
        for x, y, c, rot in [(16, 30, '{c2}', 30), (96, 24, '{c3}', -20), (104, 62, '{c2}', 50),
                             (12, 70, '{c1}', -40), (30, 100, '{c3}', 15), (92, 98, '{c1}', 60)])
    return (confetti
            + f'<path d="M60 14 L88 84 H32 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            + f'<path d="M44 52 L76 52 L82 68 L38 68 Z" fill="{{c2}}"/>'
            + f'<circle cx="60" cy="14" r="10" fill="{{c3}}" stroke="{W}" stroke-width="4"/>'
            + f'<rect x="28" y="84" width="64" height="12" rx="6" fill="{{c3}}"/>')


def m_cake(r):
    return (f'<rect x="18" y="66" width="84" height="40" rx="8" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M18 74 Q30 88 42 74 Q54 88 66 74 Q78 88 90 74 Q98 84 102 74 L102 66 L18 66 Z" fill="{{c2}}"/>'
            f'<rect x="34" y="40" width="52" height="28" rx="7" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            + ''.join(f'<rect x="{x}" y="22" width="6" height="18" rx="3" fill="{W}"/>'
                      f'<ellipse cx="{x+3}" cy="16" rx="5" ry="8" fill="{{c2}}"/>' for x in (42, 57, 72))
            + heart_path(60, 90, 11, W))


def m_cupcake(r):
    return (f'<path d="M32 62 H88 L80 108 H40 Z" fill="{{c3}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M46 66 L50 104 M60 66 V104 M74 66 L70 104" stroke="{{c2}}" stroke-width="4"/>'
            f'<path d="M26 62 A20 18 0 0 1 44 40 A22 20 0 0 1 76 40 A20 18 0 0 1 94 62 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="60" cy="30" r="10" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            + sparkle(98, 34, 8, '{c2}') + sparkle(20, 44, 7, '{c3}'))


def m_coffee(r):
    return (f'<path d="M30 38 H84 L78 104 Q60 110 42 104 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<rect x="26" y="28" width="62" height="12" rx="6" fill="{{c3}}"/>'
            f'<rect x="36" y="58" width="42" height="26" rx="6" fill="{{c2}}"/>'
            + heart_path(57, 72, 10, W)
            + f'<path d="M46 18 Q42 10 48 4 M64 18 Q60 10 66 4" fill="none" stroke="{{c2}}" stroke-width="4" stroke-linecap="round"/>'
            + sparkle(98, 60, 9, '{c2}'))


def m_pizza(r):
    return (f'<path d="M14 30 Q60 14 106 30 L60 110 Z" fill="{{c2}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M14 30 Q60 14 106 30 L100 44 Q60 30 20 44 Z" fill="{{c3}}"/>'
            f'<circle cx="44" cy="52" r="10" fill="{{c1}}"/><circle cx="76" cy="50" r="10" fill="{{c1}}"/><circle cx="60" cy="78" r="10" fill="{{c1}}"/>'
            f'<circle cx="44" cy="52" r="4" fill="{{c3}}"/><circle cx="76" cy="50" r="4" fill="{{c3}}"/><circle cx="60" cy="78" r="4" fill="{{c3}}"/>'
            + sparkle(100, 88, 8, '{c1}'))


def m_burger(r):
    return (f'<path d="M20 52 A40 34 0 0 1 100 52 Z" fill="{{c2}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="44" cy="36" rx="5" ry="3" fill="{W}"/><ellipse cx="64" cy="30" rx="5" ry="3" fill="{W}"/><ellipse cx="80" cy="40" rx="5" ry="3" fill="{W}"/>'
            f'<path d="M16 58 Q30 70 44 58 Q58 70 72 58 Q88 70 104 58 L104 66 L16 66 Z" fill="{{c1}}"/>'
            f'<rect x="18" y="68" width="84" height="12" rx="6" fill="{{c3}}"/>'
            f'<path d="M20 84 H100 A40 22 0 0 1 20 84 Z" fill="{{c2}}" stroke="{W}" stroke-width="5"/>')


def m_icecream(r):
    return (f'<path d="M38 58 H82 L60 112 Z" fill="{{c3}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M46 72 L72 64 M50 86 L68 78" stroke="{{c2}}" stroke-width="4"/>'
            f'<circle cx="42" cy="48" r="17" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            f'<circle cx="78" cy="48" r="17" fill="{{c1}}" stroke="{W}" stroke-width="4"/>'
            f'<circle cx="60" cy="34" r="19" fill="{{c1}}" stroke="{W}" stroke-width="4"/>'
            f'<circle cx="60" cy="12" r="8" fill="{{c3}}" stroke="{W}" stroke-width="3"/>'
            + sparkle(100, 30, 8, '{c2}'))


def m_donut(r):
    sprinkles = ''.join(
        f'<rect x="{x}" y="{y}" width="10" height="4" rx="2" fill="{c}" transform="rotate({rot} {x} {y})"/>'
        for x, y, c, rot in [(36, 36, '{c2}', 30), (72, 30, W, -20), (88, 56, '{c3}', 60),
                             (30, 66, '{c3}', -40), (52, 88, '{c2}', 15), (82, 84, W, 45)])
    return (f'<circle cx="60" cy="60" r="46" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M60 14 A46 46 0 0 1 106 60 Q94 52 88 64 Q76 48 62 60 Q48 46 36 60 Q24 48 14 60 A46 46 0 0 1 60 14 Z" fill="{{c1}}"/>'
            + sprinkles
            + f'<circle cx="60" cy="60" r="16" fill="{W}"/><circle cx="60" cy="60" r="16" fill="none" stroke="{{c3}}" stroke-width="4"/>')


def m_strawberry(r):
    seeds = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="3" ry="4.5" fill="{W}" opacity="0.85"/>'
                    for x, y in [(44, 56), (60, 50), (76, 56), (50, 74), (70, 74), (60, 90)])
    return (f'<path d="M60 108 C28 84 20 56 36 40 C48 30 72 30 84 40 C100 56 92 84 60 108 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M60 38 Q44 18 26 24 Q40 34 44 40 Q50 22 60 14 Q70 22 76 40 Q80 34 94 24 Q76 18 60 38 Z" fill="{{c3}}"/>'
            + seeds)


def m_camera(r):
    return (f'<rect x="14" y="38" width="92" height="62" rx="12" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="42" y="26" width="36" height="16" rx="6" fill="{{c3}}"/>'
            f'<circle cx="60" cy="69" r="22" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="60" cy="69" r="12" fill="{{c2}}"/><circle cx="54" cy="63" r="4" fill="{W}"/>'
            f'<circle cx="94" cy="50" r="5" fill="{{c2}}"/><rect x="22" y="46" width="14" height="8" rx="3" fill="{W}"/>'
            + sparkle(104, 22, 9, '{c2}'))


def m_music(r):
    return (f'<path d="M48 88 V30 L92 20 V76" fill="none" stroke="{{c1}}" stroke-width="9" stroke-linejoin="round"/>'
            f'<path d="M48 44 L92 34" stroke="{{c2}}" stroke-width="9"/>'
            f'<ellipse cx="38" cy="92" rx="15" ry="11" fill="{{c1}}" stroke="{W}" stroke-width="4" transform="rotate(-16 38 92)"/>'
            f'<ellipse cx="82" cy="80" rx="15" ry="11" fill="{{c3}}" stroke="{W}" stroke-width="4" transform="rotate(-16 82 80)"/>'
            + sparkle(24, 30, 9, '{c2}') + heart_path(102, 100, 10, '{c2}'))


def m_headphones(r):
    return (f'<path d="M26 84 V62 A34 34 0 0 1 94 62 V84" fill="none" stroke="{{c3}}" stroke-width="11" stroke-linecap="round"/>'
            f'<rect x="14" y="66" width="26" height="40" rx="12" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="80" y="66" width="26" height="40" rx="12" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="22" y="76" width="10" height="20" rx="5" fill="{{c2}}"/><rect x="88" y="76" width="10" height="20" rx="5" fill="{{c2}}"/>'
            + sparkle(60, 22, 10, '{c2}'))


def m_mic(r):
    return (f'<rect x="46" y="10" width="28" height="52" rx="14" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M46 28 H74 M46 40 H74" stroke="{{c2}}" stroke-width="5"/>'
            f'<path d="M30 48 A30 30 0 0 0 90 48" fill="none" stroke="{{c3}}" stroke-width="8" stroke-linecap="round"/>'
            f'<path d="M60 80 V100 M40 106 H80" stroke="{{c3}}" stroke-width="8" stroke-linecap="round"/>'
            + sparkle(96, 30, 9, '{c2}') + sparkle(22, 84, 8, '{c1}'))


def m_gamepad(r):
    return (f'<path d="M30 44 H90 Q108 44 110 72 L112 88 Q112 102 98 100 Q88 98 80 86 H40 Q32 98 22 100 Q8 102 8 88 L10 72 Q12 44 30 44 Z" '
            f'fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M32 62 H44 M38 56 V68" stroke="{W}" stroke-width="7" stroke-linecap="round"/>'
            f'<circle cx="82" cy="56" r="6" fill="{{c2}}"/><circle cx="94" cy="68" r="6" fill="{{c3}}"/>'
            f'<circle cx="70" cy="68" r="6" fill="{W}"/><circle cx="82" cy="80" r="6" fill="{{c2}}"/>'
            + sparkle(102, 26, 9, '{c2}'))


def m_rocket(r):
    return (f'<path d="M60 8 Q86 34 84 72 L36 72 Q34 34 60 8 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="60" cy="44" r="13" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            f'<path d="M36 62 Q16 78 20 98 L38 84 Z" fill="{{c3}}"/><path d="M84 62 Q104 78 100 98 L82 84 Z" fill="{{c3}}"/>'
            f'<path d="M48 74 H72 L66 92 H54 Z" fill="{{c3}}"/>'
            f'<path d="M60 92 Q50 104 60 116 Q70 104 60 92 Z" fill="{{c2}}"/>'
            + star_path(22, 30, 9, '{c2}') + star_path(100, 44, 8, '{c1}'))


def m_planet(r):
    return (f'<circle cx="60" cy="58" r="34" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M30 46 Q52 58 90 42 M34 76 Q58 88 88 70" fill="none" stroke="{{c2}}" stroke-width="7"/>'
            f'<ellipse cx="60" cy="62" rx="56" ry="15" fill="none" stroke="{{c3}}" stroke-width="8" transform="rotate(-14 60 62)"/>'
            + star_path(100, 20, 9, '{c2}') + sparkle(18, 96, 8, '{c2}'))


def m_trophy(r):
    return (f'<path d="M34 18 H86 V48 A26 26 0 0 1 34 48 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M34 26 H18 A16 16 0 0 0 36 50 M86 26 H102 A16 16 0 0 1 84 50" fill="none" stroke="{{c2}}" stroke-width="8"/>'
            + star_path(60, 42, 14, W)
            + f'<rect x="52" y="72" width="16" height="16" fill="{{c3}}"/>'
            + f'<rect x="36" y="88" width="48" height="14" rx="5" fill="{{c3}}" stroke="{W}" stroke-width="4"/>')


def m_medal(r):
    return (f'<path d="M44 8 L60 44 L76 8 L92 8 L68 58 H52 L28 8 Z" fill="{{c2}}"/>'
            f'<circle cx="60" cy="80" r="30" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="60" cy="80" r="21" fill="none" stroke="{{c3}}" stroke-width="4" stroke-dasharray="6 5"/>'
            + star_path(60, 80, 14, W))


def m_ball(r, kind='soccer'):
    if kind == 'basket':
        lines = (f'<path d="M14 60 H106 M60 14 V106 M28 26 Q52 60 28 94 M92 26 Q68 60 92 94" '
                 f'fill="none" stroke="{K}" stroke-width="4"/>')
        return f'<circle cx="60" cy="60" r="46" fill="{{c1}}" stroke="{W}" stroke-width="5"/>' + lines
    return (f'<circle cx="60" cy="60" r="46" fill="{W}" stroke="{{c3}}" stroke-width="5"/>'
            + star_path(60, 60, 17, '{c1}', points=5)
            + ''.join(star_path(60 + 36 * math.cos(a), 60 + 36 * math.sin(a), 11, '{c3}')
                      for a in [i * math.pi / 2.5 - 1.2 for i in range(5)]))


def m_sneaker(r):
    return (f'<path d="M14 78 Q14 60 34 56 L58 34 Q66 28 74 36 L84 48 Q104 54 106 70 L106 78 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M14 78 H106 L106 92 Q60 100 14 92 Z" fill="{W}" stroke="{{c3}}" stroke-width="4"/>'
            f'<path d="M52 48 L66 56 M60 40 L74 48" stroke="{W}" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M20 84 H100" stroke="{{c2}}" stroke-width="5"/>'
            + sparkle(96, 24, 9, '{c2}'))


def m_plane(r):
    return (f'<path d="M10 66 L110 22 L76 104 L58 78 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M58 78 L110 22" stroke="{{c3}}" stroke-width="5"/>'
            f'<path d="M58 78 L52 100 L68 88" fill="{{c2}}"/>'
            f'<path d="M14 92 Q34 84 44 96 M8 104 Q28 98 38 108" fill="none" stroke="{{c2}}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>')


def m_pin(r):
    return (f'<path d="M60 110 C34 82 22 62 22 44 A38 38 0 0 1 98 44 C98 62 86 82 60 110 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="60" cy="44" r="17" fill="{W}"/>'
            + heart_path(60, 46, 11, '{c3}')
            + sparkle(100, 96, 8, '{c2}'))


def m_suitcase(r):
    return (f'<rect x="18" y="40" width="84" height="62" rx="12" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M44 40 V28 A8 8 0 0 1 52 20 H68 A8 8 0 0 1 76 28 V40" fill="none" stroke="{{c3}}" stroke-width="8"/>'
            f'<rect x="18" y="64" width="84" height="10" fill="{{c2}}"/>'
            f'<rect x="36" y="52" width="14" height="14" rx="4" fill="{W}"/><rect x="70" y="80" width="14" height="14" rx="4" fill="{{c3}}"/>'
            + star_path(82, 54, 9, W))


def m_cassette(r):
    return (f'<rect x="10" y="30" width="100" height="62" rx="10" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="22" y="42" width="76" height="30" rx="8" fill="{{c2}}"/>'
            f'<circle cx="42" cy="57" r="10" fill="{W}"/><circle cx="78" cy="57" r="10" fill="{W}"/>'
            f'<circle cx="42" cy="57" r="4" fill="{{c3}}"/><circle cx="78" cy="57" r="4" fill="{{c3}}"/>'
            f'<path d="M34 92 L44 76 H76 L86 92 Z" fill="{{c1}}"/>'
            + sparkle(104, 18, 8, '{c1}'))


def m_vinyl(r):
    grooves = ''.join(f'<circle cx="60" cy="60" r="{r_}" fill="none" stroke="{W}" stroke-width="2" opacity="0.35"/>'
                      for r_ in (40, 33, 26))
    return (f'<circle cx="60" cy="60" r="48" fill="{K}" stroke="{W}" stroke-width="5"/>' + grooves
            + f'<circle cx="60" cy="60" r="17" fill="{{c1}}"/><circle cx="60" cy="60" r="5" fill="{W}"/>'
            + f'<path d="M28 34 A40 40 0 0 1 52 22" fill="none" stroke="{{c2}}" stroke-width="6" stroke-linecap="round"/>'
            + sparkle(102, 96, 9, '{c2}'))


def m_bubble(r, word='HI!'):
    return (f'<rect x="12" y="24" width="96" height="62" rx="20" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M40 86 L34 110 L66 86 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<rect x="24" y="80" width="34" height="8" fill="{{c1}}"/>'
            + text_el(word, 60, 66, 30 if len(word) <= 4 else 24, W))


def m_badge_word(r, word='NEW'):
    return (star_path(60, 60, 50, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"', points=12, inner=0.82)
            + text_el(word, 60, 70, 24 if len(word) <= 4 else 19, W))


def m_tag(r, word='SALE'):
    return (f'<path d="M18 18 H66 L104 56 A10 10 0 0 1 104 70 L70 104 A10 10 0 0 1 56 104 L18 66 Z" '
            f'fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="36" cy="36" r="8" fill="{W}"/>'
            f'<g transform="rotate(45 66 70)">' + text_el(word, 66, 79, 21, W) + '</g>')


def m_check_badge(r):
    return (f'<circle cx="60" cy="60" r="46" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<circle cx="60" cy="60" r="36" fill="none" stroke="{{c2}}" stroke-width="4" stroke-dasharray="7 6"/>'
            f'<path d="M40 62 L55 77 L82 44" fill="none" stroke="{W}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>'
            + sparkle(100, 24, 9, '{c2}'))


def m_thumb(r):
    return (f'<path d="M34 104 V56 H52 L66 20 Q76 16 80 28 L76 52 H98 Q108 52 106 64 L100 94 Q98 104 88 104 Z" '
            f'fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<rect x="16" y="56" width="18" height="48" rx="6" fill="{{c3}}" stroke="{W}" stroke-width="4"/>'
            + sparkle(102, 24, 9, '{c2}') + heart_path(24, 30, 11, '{c2}'))


def m_bell(r):
    return (f'<path d="M60 16 A34 34 0 0 1 94 50 V76 L104 90 H16 L26 76 V50 A34 34 0 0 1 60 16 Z" '
            f'fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="60" cy="100" r="10" fill="{{c3}}" stroke="{W}" stroke-width="4"/>'
            f'<path d="M40 44 A22 22 0 0 1 52 30" fill="none" stroke="{W}" stroke-width="6" stroke-linecap="round" opacity="0.7"/>'
            f'<path d="M14 34 Q8 52 16 68 M106 34 Q112 52 104 68" fill="none" stroke="{{c2}}" stroke-width="6" stroke-linecap="round"/>')


def m_play(r):
    return (f'<rect x="14" y="26" width="92" height="68" rx="16" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M50 42 L82 60 L50 78 Z" fill="{{c1}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
            + sparkle(102, 16, 9, '{c2}') + heart_path(20, 104, 10, '{c1}'))


def m_arrow_curve(r):
    return (f'<path d="M22 96 Q16 40 66 30" fill="none" stroke="{{c1}}" stroke-width="15" stroke-linecap="round"/>'
            f'<path d="M44 14 L84 26 L58 52 Z" fill="{{c2}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
            + sparkle(96, 84, 11, '{c3}') + sparkle(30, 110, 8, '{c2}'))


def m_arrow_zig(r):
    return (f'<path d="M14 84 L44 44 L62 70 L92 28" fill="none" stroke="{{c1}}" stroke-width="14" '
            f'stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M70 20 L104 22 L96 54 Z" fill="{{c2}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
            + sparkle(24, 24, 9, '{c2}'))


def m_frame(r):
    return (f'<rect x="18" y="14" width="84" height="92" rx="8" fill="{W}" stroke="{{c3}}" stroke-width="4"/>'
            f'<rect x="28" y="24" width="64" height="58" fill="{{c2}}"/>'
            f'<circle cx="76" cy="40" r="9" fill="{{c1}}"/>'
            f'<path d="M28 82 L50 54 L66 72 L78 60 L92 82 Z" fill="{{c3}}"/>'
            + heart_path(60, 96, 9, '{c1}'))


def m_cube(r):
    return (f'<path d="M60 14 L102 38 V84 L60 108 L18 84 V38 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M18 38 L60 62 L102 38 L60 14 Z" fill="{{c2}}"/>'
            f'<path d="M60 62 V108 L18 84 V38 Z" fill="{{c3}}" opacity="0.55"/>'
            f'<path d="M60 62 L102 38 V84 L60 108 Z" fill="{K}" opacity="0.18"/>'
            + sparkle(102, 20, 9, '{c2}'))


def m_torus(r):
    return (f'<circle cx="60" cy="60" r="44" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M60 16 A44 44 0 0 1 104 60 L84 60 A24 24 0 0 0 60 36 Z" fill="{{c2}}"/>'
            f'<path d="M16 60 A44 44 0 0 0 60 104 L60 84 A24 24 0 0 1 36 60 Z" fill="{{c3}}" opacity="0.6"/>'
            f'<circle cx="60" cy="60" r="20" fill="{W}"/><circle cx="60" cy="60" r="20" fill="none" stroke="{{c3}}" stroke-width="4"/>')


def m_pumpkin(r):
    return (f'<ellipse cx="38" cy="66" rx="26" ry="36" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="82" cy="66" rx="26" ry="36" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<ellipse cx="60" cy="66" rx="28" ry="40" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M60 28 Q56 12 72 10 Q68 22 66 30 Z" fill="{{c3}}"/>'
            f'<path d="M42 58 L52 48 L56 62 Z M78 58 L68 48 L64 62 Z" fill="{K}"/>'
            f'<path d="M38 78 Q48 70 54 80 Q60 70 66 80 Q72 70 82 78 Q74 94 60 94 Q46 94 38 78 Z" fill="{K}"/>')


def m_ghost(r):
    return (f'<path d="M28 106 V58 A32 34 0 0 1 92 58 V106 L78 94 L66 106 L54 94 L42 106 Z" '
            f'fill="{W}" stroke="{{c2}}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="47" cy="56" r="5" fill="{K}"/><circle cx="73" cy="56" r="5" fill="{K}"/>'
            f'<ellipse cx="60" cy="70" rx="7" ry="9" fill="{K}"/>'
            f'<circle cx="38" cy="68" r="6" fill="{{c1}}" opacity="0.7"/><circle cx="82" cy="68" r="6" fill="{{c1}}" opacity="0.7"/>'
            + sparkle(100, 30, 9, '{c1}'))


def m_tree(r):
    return (f'<path d="M60 8 L86 44 H72 L94 74 H26 L48 44 H34 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<rect x="52" y="74" width="16" height="20" fill="{{c3}}"/>'
            + star_path(60, 14, 11, '{c2}')
            + f'<circle cx="48" cy="50" r="6" fill="{{c2}}"/><circle cx="72" cy="58" r="6" fill="{{c3}}"/>'
            + f'<circle cx="56" cy="68" r="6" fill="{{c2}}"/><circle cx="82" cy="72" r="5" fill="{W}"/>'
            + f'<path d="M30 96 H90" stroke="{{c2}}" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 10"/>')


def m_snowman(r):
    return (f'<circle cx="60" cy="82" r="30" fill="{W}" stroke="{{c2}}" stroke-width="5"/>'
            f'<circle cx="60" cy="40" r="22" fill="{W}" stroke="{{c2}}" stroke-width="5"/>'
            f'<rect x="40" y="8" width="40" height="10" rx="5" fill="{{c3}}"/><rect x="46" y="-2" width="28" height="14" rx="4" fill="{{c3}}"/>'
            f'<circle cx="52" cy="38" r="3.5" fill="{K}"/><circle cx="68" cy="38" r="3.5" fill="{K}"/>'
            f'<path d="M60 44 L78 48 L60 52 Z" fill="{{c1}}"/>'
            f'<path d="M42 56 Q60 66 78 56 L78 66 Q60 76 42 66 Z" fill="{{c1}}"/>'
            f'<circle cx="60" cy="82" r="4" fill="{K}"/><circle cx="60" cy="96" r="4" fill="{K}"/>')


def m_ornament(r):
    return (f'<path d="M60 4 V22" stroke="{{c3}}" stroke-width="4"/>'
            f'<rect x="50" y="20" width="20" height="12" rx="4" fill="{{c3}}"/>'
            f'<circle cx="60" cy="70" r="40" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M24 58 Q60 76 96 58 M26 84 Q60 100 94 84" fill="none" stroke="{{c2}}" stroke-width="6"/>'
            + star_path(60, 70, 13, W)
            + sparkle(100, 34, 8, '{c2}'))


def m_candy(r):
    return (f'<circle cx="60" cy="60" r="30" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M60 30 A30 30 0 0 1 90 60 L60 60 Z" fill="{{c2}}"/>'
            f'<path d="M60 90 A30 30 0 0 1 30 60 L60 60 Z" fill="{{c2}}"/>'
            f'<path d="M34 44 L12 30 L20 60 L12 90 L34 76 Z" fill="{{c3}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
            f'<path d="M86 44 L108 30 L100 60 L108 90 L86 76 Z" fill="{{c3}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>')


def m_clock(r):
    return (f'<circle cx="60" cy="62" r="46" fill="{W}" stroke="{{c1}}" stroke-width="9"/>'
            f'<path d="M60 62 V36 M60 62 L80 74" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
            f'<circle cx="60" cy="62" r="6" fill="{{c3}}"/>'
            + ''.join(f'<circle cx="{60+36*math.cos(a):.0f}" cy="{62+36*math.sin(a):.0f}" r="3.5" fill="{{c2}}"/>'
                      for a in [i * math.pi / 2 for i in range(4)])
            + sparkle(102, 18, 8, '{c2}'))


def m_bulb(r):
    return (f'<path d="M60 12 A36 36 0 0 1 84 66 Q78 78 72 84 H48 Q42 78 36 66 A36 36 0 0 1 60 12 Z" '
            f'fill="{{c2}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M50 84 H70 M50 94 H70" stroke="{{c3}}" stroke-width="7" stroke-linecap="round"/>'
            f'<path d="M52 66 Q60 44 68 66" fill="none" stroke="{{c1}}" stroke-width="5"/>'
            + ''.join(f'<line x1="{60+48*math.cos(a):.0f}" y1="{46+48*math.sin(a):.0f}" '
                      f'x2="{60+56*math.cos(a):.0f}" y2="{46+56*math.sin(a):.0f}" stroke="{{c1}}" stroke-width="6" stroke-linecap="round"/>'
                      for a in [i * math.pi / 4 + 0.4 for i in range(8)]))


def m_fire(r):
    return (f'<path d="M60 6 Q66 30 84 44 Q102 62 96 86 Q90 110 60 112 Q30 110 24 86 Q18 62 38 44 '
            f'Q34 62 46 68 Q42 44 60 6 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M60 58 Q76 74 72 92 Q68 106 60 106 Q44 104 46 88 Q48 72 60 58 Z" fill="{{c2}}"/>'
            + sparkle(98, 30, 8, '{c2}') + sparkle(20, 52, 7, '{c3}'))


def m_drop(r):
    return (f'<path d="M60 8 Q92 52 92 76 A32 32 0 0 1 28 76 Q28 52 60 8 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M44 66 A18 20 0 0 0 50 92" fill="none" stroke="{W}" stroke-width="6" stroke-linecap="round" opacity="0.75"/>'
            f'<circle cx="68" cy="74" r="4" fill="{K}"/><circle cx="50" cy="74" r="4" fill="{K}"/>'
            + sparkle(98, 34, 9, '{c2}'))


def m_wave(r):
    return (f'<path d="M8 78 Q28 52 48 78 Q68 104 88 78 Q100 62 112 74 L112 104 Q60 116 8 104 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M8 60 Q28 38 48 60 Q68 82 88 60" fill="none" stroke="{{c2}}" stroke-width="9" stroke-linecap="round"/>'
            f'<circle cx="88" cy="30" r="15" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            + sparkle(30, 26, 9, '{c3}'))


def m_butterfly(r):
    return (f'<ellipse cx="34" cy="42" rx="24" ry="18" fill="{{c1}}" stroke="{W}" stroke-width="4" transform="rotate(-28 34 42)"/>'
            f'<ellipse cx="86" cy="42" rx="24" ry="18" fill="{{c1}}" stroke="{W}" stroke-width="4" transform="rotate(28 86 42)"/>'
            f'<ellipse cx="38" cy="78" rx="20" ry="15" fill="{{c2}}" stroke="{W}" stroke-width="4" transform="rotate(24 38 78)"/>'
            f'<ellipse cx="82" cy="78" rx="20" ry="15" fill="{{c2}}" stroke="{W}" stroke-width="4" transform="rotate(-24 82 78)"/>'
            f'<ellipse cx="60" cy="62" rx="9" ry="30" fill="{{c3}}"/>'
            f'<path d="M56 34 Q44 18 34 16 M64 34 Q76 18 86 16" fill="none" stroke="{{c3}}" stroke-width="4" stroke-linecap="round"/>'
            f'<circle cx="34" cy="16" r="5" fill="{{c3}}"/><circle cx="86" cy="16" r="5" fill="{{c3}}"/>'
            f'<circle cx="34" cy="42" r="6" fill="{W}" opacity="0.8"/><circle cx="86" cy="42" r="6" fill="{W}" opacity="0.8"/>')


def m_bee(r):
    return (f'<ellipse cx="42" cy="36" rx="18" ry="12" fill="{W}" opacity="0.9" transform="rotate(-24 42 36)"/>'
            f'<ellipse cx="80" cy="34" rx="18" ry="12" fill="{W}" opacity="0.9" transform="rotate(24 80 34)"/>'
            f'<ellipse cx="60" cy="70" rx="36" ry="32" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<path d="M42 44 Q36 70 42 96 M62 40 Q58 70 62 100" fill="none" stroke="{K}" stroke-width="10"/>'
            f'<circle cx="82" cy="64" r="4.5" fill="{K}"/>'
            f'<path d="M78 78 Q86 84 92 78" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
            f'<path d="M26 70 L12 76 L26 84 Z" fill="{K}"/>')


def m_shield(r):
    return (f'<path d="M60 10 L100 24 V58 Q100 94 60 112 Q20 94 20 58 V24 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M60 22 L88 32 V58 Q88 86 60 100 Q32 86 32 58 V32 Z" fill="{{c2}}" opacity="0.5"/>'
            f'<path d="M42 60 L55 74 L80 44" fill="none" stroke="{W}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')


def m_key(r):
    return (f'<circle cx="40" cy="44" r="26" fill="none" stroke="{{c1}}" stroke-width="13"/>'
            f'<path d="M58 62 L100 104 M84 88 L98 74 M70 74 L82 62" stroke="{{c1}}" stroke-width="13" stroke-linecap="round"/>'
            + sparkle(98, 26, 10, '{c2}') + heart_path(40, 44, 12, '{c2}'))


def m_eyes(r):
    return (f'<ellipse cx="38" cy="60" rx="24" ry="30" fill="{W}" stroke="{{c3}}" stroke-width="5"/>'
            f'<ellipse cx="82" cy="60" rx="24" ry="30" fill="{W}" stroke="{{c3}}" stroke-width="5"/>'
            f'<circle cx="44" cy="66" r="11" fill="{{c1}}"/><circle cx="88" cy="66" r="11" fill="{{c1}}"/>'
            f'<circle cx="44" cy="66" r="5" fill="{K}"/><circle cx="88" cy="66" r="5" fill="{K}"/>'
            f'<circle cx="48" cy="61" r="3" fill="{W}"/><circle cx="92" cy="61" r="3" fill="{W}"/>')


def m_lips(r):
    return (f'<path d="M14 62 Q36 34 54 52 Q60 44 66 52 Q84 34 106 62 Q84 96 60 96 Q36 96 14 62 Z" '
            f'fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M14 62 Q60 74 106 62 Q84 84 60 84 Q36 84 14 62 Z" fill="{{c3}}" opacity="0.45"/>'
            f'<ellipse cx="42" cy="54" rx="10" ry="5" fill="{W}" opacity="0.6" transform="rotate(-16 42 54)"/>'
            + sparkle(102, 28, 9, '{c2}'))


def m_ribbon(r, word='TOP'):
    return (f'<path d="M14 44 H106 L96 62 L106 80 H14 L24 62 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M14 44 L4 34 V90 L14 80 M106 44 L116 34 V90 L106 80" fill="{{c3}}"/>'
            + text_el(word, 60, 72, 26, W))


def m_phone(r):
    return (f'<rect x="36" y="8" width="48" height="104" rx="12" fill="{{c3}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="43" y="22" width="34" height="72" rx="5" fill="{{c2}}"/>'
            + heart_path(60, 54, 15, '{c1}')
            + f'<circle cx="60" cy="103" r="5" fill="{W}"/>'
            + sparkle(98, 30, 9, '{c1}') + sparkle(20, 88, 8, '{c2}'))


def m_tv(r):
    return (f'<path d="M44 30 L24 10 M76 30 L96 10" stroke="{{c3}}" stroke-width="6" stroke-linecap="round"/>'
            f'<rect x="14" y="30" width="92" height="68" rx="12" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
            f'<rect x="24" y="40" width="56" height="48" rx="8" fill="{{c2}}"/>'
            f'<path d="M44 52 L66 64 L44 76 Z" fill="{W}"/>'
            f'<circle cx="94" cy="50" r="6" fill="{W}"/><circle cx="94" cy="70" r="6" fill="{{c3}}"/>'
            f'<path d="M36 98 L30 110 M84 98 L90 110" stroke="{{c3}}" stroke-width="6" stroke-linecap="round"/>')


def m_dumbbell(r):
    return (f'<rect x="34" y="52" width="52" height="16" rx="8" fill="{{c3}}"/>'
            f'<rect x="20" y="34" width="16" height="52" rx="7" fill="{{c1}}" stroke="{W}" stroke-width="4"/>'
            f'<rect x="84" y="34" width="16" height="52" rx="7" fill="{{c1}}" stroke="{W}" stroke-width="4"/>'
            f'<rect x="6" y="44" width="14" height="32" rx="6" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            f'<rect x="100" y="44" width="14" height="32" rx="6" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            + sparkle(60, 22, 10, '{c2}'))


def m_compass(r):
    return (f'<circle cx="60" cy="60" r="47" fill="{W}" stroke="{{c3}}" stroke-width="7"/>'
            f'<path d="M60 24 L72 60 L60 96 L48 60 Z" fill="{{c1}}"/>'
            f'<path d="M24 60 L60 48 L96 60 L60 72 Z" fill="{{c2}}"/>'
            f'<circle cx="60" cy="60" r="8" fill="{{c3}}" stroke="{W}" stroke-width="3"/>'
            + text_el('N', 60, 20, 15, '{c3}'))


def m_mountain(r):
    return (f'<circle cx="88" cy="30" r="15" fill="{{c2}}" stroke="{W}" stroke-width="4"/>'
            f'<path d="M6 104 L48 36 L76 78 L90 56 L114 104 Z" fill="{{c1}}" stroke="{W}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M48 36 L60 56 L50 62 L42 52 Z" fill="{W}"/>'
            f'<path d="M6 104 H114" stroke="{{c3}}" stroke-width="7" stroke-linecap="round"/>')


def m_palm(r):
    leaves = ''.join(
        f'<path d="M60 44 Q{60+dx} {18+dy} {60+dx*1.7:.0f} {34+dy*1.6:.0f}" fill="none" stroke="{{c3}}" stroke-width="9" stroke-linecap="round"/>'
        for dx, dy in [(-30, 0), (-18, -12), (0, -16), (18, -12), (30, 0)])
    return (leaves
            + f'<path d="M60 44 Q54 76 60 108" fill="none" stroke="{{c2}}" stroke-width="11" stroke-linecap="round"/>'
            + f'<circle cx="50" cy="50" r="8" fill="{{c1}}"/><circle cx="70" cy="50" r="8" fill="{{c1}}"/>'
            + f'<path d="M24 110 Q60 100 96 110" fill="none" stroke="{{c1}}" stroke-width="7" stroke-linecap="round"/>')


MOTIFS = {
    'face-happy': lambda r: m_face(r, 'happy', 'grin'),
    'face-wink': lambda r: m_face(r, 'wink', 'smile'),
    'face-love': lambda r: m_face(r, 'heart', 'smile'),
    'face-star': lambda r: m_face(r, 'star', 'wow'),
    'face-sleepy': lambda r: m_face(r, 'sleepy', 'flat',
                                    text_el('Z', 98, 30, 22, '{c3}') + text_el('z', 108, 16, 15, '{c2}')),
    'face-cool': lambda r: m_face(r, 'dot', 'cat',
                                  f'<path d="M24 44 H96 L90 64 Q76 72 64 62 L60 56 L56 62 Q44 72 30 64 Z" fill="{K}"/>'
                                  f'<path d="M34 50 L52 50 M68 50 L86 50" stroke="{W}" stroke-width="4" opacity="0.6"/>'),
    'cat': m_cat, 'dog': m_dog, 'bunny': m_bunny, 'bear': m_bear,
    'frog': m_frog, 'chick': m_chick, 'owl': m_owl, 'penguin': m_penguin,
    'heart': m_heart, 'hearts': m_hearts, 'heart-wings': m_heart_wings,
    'star': m_star, 'sparkles': m_sparkles, 'crown': m_crown, 'gem': m_gem,
    'bolt': m_bolt, 'rainbow': m_rainbow, 'cloud': m_cloud, 'sun': m_sun,
    'moon': m_moon, 'snowflake': m_snowflake, 'flower': m_flower,
    'tulip': m_tulip, 'leaf': m_leaf, 'mushroom': m_mushroom,
    'cactus': m_cactus, 'balloon': m_balloon, 'gift': m_gift,
    'party': m_party, 'cake': m_cake, 'cupcake': m_cupcake,
    'coffee': m_coffee, 'pizza': m_pizza, 'burger': m_burger,
    'icecream': m_icecream, 'donut': m_donut, 'strawberry': m_strawberry,
    'camera': m_camera, 'music': m_music, 'headphones': m_headphones,
    'mic': m_mic, 'gamepad': m_gamepad, 'rocket': m_rocket,
    'planet': m_planet, 'trophy': m_trophy, 'medal': m_medal,
    'soccer': lambda r: m_ball(r, 'soccer'), 'basketball': lambda r: m_ball(r, 'basket'),
    'sneaker': m_sneaker, 'plane': m_plane, 'pin': m_pin,
    'suitcase': m_suitcase, 'cassette': m_cassette, 'vinyl': m_vinyl,
    'bubble-hi': lambda r: m_bubble(r, 'HI!'),
    'bubble-wow': lambda r: m_bubble(r, 'WOW'),
    'bubble-ok': lambda r: m_bubble(r, 'OK!'),
    'bubble-yay': lambda r: m_bubble(r, 'YAY!'),
    'bubble-love': lambda r: m_bubble(r, 'LOVE'),
    'badge-new': lambda r: m_badge_word(r, 'NEW'),
    'badge-hot': lambda r: m_badge_word(r, 'HOT'),
    'badge-top': lambda r: m_badge_word(r, 'TOP'),
    'badge-go': lambda r: m_badge_word(r, 'GO!'),
    'tag-sale': lambda r: m_tag(r, 'SALE'),
    'tag-off': lambda r: m_tag(r, '-50%'),
    'check': m_check_badge, 'thumb': m_thumb, 'bell': m_bell,
    'play': m_play, 'arrow-curve': m_arrow_curve, 'arrow-zig': m_arrow_zig,
    'frame': m_frame, 'cube': m_cube, 'torus': m_torus,
    'pumpkin': m_pumpkin, 'ghost': m_ghost, 'tree': m_tree,
    'snowman': m_snowman, 'ornament': m_ornament, 'candy': m_candy,
    'clock': m_clock, 'bulb': m_bulb, 'fire': m_fire, 'drop': m_drop,
    'wave': m_wave, 'butterfly': m_butterfly, 'bee': m_bee,
    'shield': m_shield, 'key': m_key, 'eyes': m_eyes, 'lips': m_lips,
    'ribbon-top': lambda r: m_ribbon(r, 'TOP'),
    'ribbon-best': lambda r: m_ribbon(r, 'BEST'),
    'ribbon-like': lambda r: m_ribbon(r, 'LIKE'),
    'phone': m_phone, 'tv': m_tv, 'dumbbell': m_dumbbell,
    'compass': m_compass, 'mountain': m_mountain, 'palm': m_palm,
}

MOTIF_CATEGORY = {}
for _m in ('face-happy', 'face-wink', 'face-love', 'face-star', 'face-sleepy', 'face-cool'):
    MOTIF_CATEGORY[_m] = 'Faces'
for _m in ('cat', 'dog', 'bunny', 'bear', 'frog', 'chick', 'owl', 'penguin',
           'flower', 'tulip', 'leaf', 'mushroom', 'cactus', 'rainbow', 'cloud',
           'sun', 'moon', 'snowflake', 'butterfly', 'bee', 'wave', 'mountain', 'palm', 'drop'):
    MOTIF_CATEGORY[_m] = 'Nature'
for _m in ('cake', 'cupcake', 'coffee', 'pizza', 'burger', 'icecream', 'donut', 'strawberry'):
    MOTIF_CATEGORY[_m] = 'Food'
for _m in ('bubble-hi', 'bubble-wow', 'bubble-ok', 'bubble-yay', 'bubble-love'):
    MOTIF_CATEGORY[_m] = 'Speech'
for _m in ('badge-new', 'badge-hot', 'badge-top', 'badge-go', 'tag-sale', 'tag-off',
           'check', 'ribbon-top', 'ribbon-best', 'ribbon-like', 'medal', 'trophy'):
    MOTIF_CATEGORY[_m] = 'Badges'
for _m in ('arrow-curve', 'arrow-zig'):
    MOTIF_CATEGORY[_m] = 'Arrows'
for _m in ('balloon', 'gift', 'party', 'candy', 'tree', 'snowman', 'ornament', 'pumpkin', 'ghost'):
    MOTIF_CATEGORY[_m] = 'Celebration'

# Themed motif pool per rail row (>=12 so a 10-base row never repeats
# a motif; variant background/accessory makes cross-row reuse distinct).
POOLS = {
    'Featured': ['star', 'heart', 'crown', 'bolt', 'gem', 'sparkles', 'rainbow', 'face-star', 'fire', 'badge-hot', 'thumb', 'ribbon-top'],
    'Basic': ['star', 'heart', 'check', 'sparkles', 'bolt', 'cloud', 'sun', 'flower', 'bubble-ok', 'arrow-curve', 'gem', 'badge-go'],
    'Love': ['heart', 'hearts', 'heart-wings', 'face-love', 'lips', 'tulip', 'bubble-love', 'key', 'gift', 'flower', 'ribbon-like', 'sparkles'],
    'Emoji': ['face-happy', 'face-wink', 'face-love', 'face-star', 'face-sleepy', 'face-cool', 'cat', 'frog', 'chick', 'bear', 'sun', 'cloud'],
    'Reaction': ['face-star', 'bubble-wow', 'thumb', 'fire', 'bolt', 'eyes', 'face-happy', 'badge-hot', 'heart', 'sparkles', 'bubble-yay', 'star'],
    'Arrow': ['arrow-curve', 'arrow-zig', 'bolt', 'play', 'pin', 'compass', 'plane', 'rocket', 'check', 'badge-go', 'star', 'sparkles'],
    'Comic Style': ['bubble-wow', 'bolt', 'star', 'badge-hot', 'face-star', 'fire', 'bubble-hi', 'eyes', 'sparkles', 'badge-go', 'thumb', 'crown'],
    'Speech Bubble': ['bubble-hi', 'bubble-wow', 'bubble-ok', 'bubble-yay', 'bubble-love', 'face-happy', 'heart', 'star', 'check', 'sparkles', 'thumb', 'bell'],
    'Countdown': ['clock', 'badge-go', 'bolt', 'star', 'bell', 'party', 'fire', 'badge-new', 'sparkles', 'crown', 'check', 'rocket'],
    'Overlay': ['sparkles', 'rainbow', 'cloud', 'frame', 'star', 'moon', 'flower', 'heart', 'wave', 'sun', 'butterfly', 'gem'],
    'Shape': ['star', 'heart', 'cube', 'torus', 'gem', 'bolt', 'cloud', 'sun', 'moon', 'flower', 'sparkles', 'shield'],
    'Cute': ['cat', 'bunny', 'bear', 'chick', 'frog', 'penguin', 'heart', 'flower', 'cupcake', 'cloud', 'strawberry', 'face-happy'],
    'Bling': ['crown', 'gem', 'star', 'sparkles', 'bolt', 'heart', 'key', 'medal', 'trophy', 'ribbon-top', 'fire', 'badge-top'],
    'Social': ['thumb', 'bell', 'bubble-hi', 'heart', 'play', 'phone', 'ribbon-like', 'check', 'face-happy', 'star', 'camera', 'badge-new'],
    'Decoration': ['flower', 'tulip', 'leaf', 'sparkles', 'rainbow', 'butterfly', 'heart', 'star', 'moon', 'cactus', 'mushroom', 'frame'],
    'Music': ['music', 'headphones', 'mic', 'vinyl', 'cassette', 'star', 'heart', 'bolt', 'sparkles', 'play', 'face-cool', 'bubble-yay'],
    'Sport': ['soccer', 'basketball', 'trophy', 'medal', 'sneaker', 'dumbbell', 'bolt', 'fire', 'badge-go', 'star', 'crown', 'check'],
    '3D': ['cube', 'torus', 'gem', 'planet', 'rocket', 'star', 'heart', 'bolt', 'crown', 'sparkles', 'balloon', 'donut'],
    'Cartoon': ['face-happy', 'cat', 'frog', 'chick', 'eyes', 'bubble-wow', 'star', 'heart', 'sun', 'cloud', 'bee', 'owl'],
    'Animals': ['cat', 'dog', 'bunny', 'bear', 'frog', 'chick', 'owl', 'penguin', 'butterfly', 'bee', 'face-happy', 'paw-heart'],
    'Birthday': ['cake', 'balloon', 'gift', 'party', 'cupcake', 'candy', 'crown', 'star', 'heart', 'sparkles', 'badge-new', 'face-happy'],
    'Weather': ['sun', 'cloud', 'rainbow', 'moon', 'snowflake', 'drop', 'bolt', 'wave', 'star', 'leaf', 'flower', 'sparkles'],
    'Travel': ['plane', 'pin', 'suitcase', 'compass', 'camera', 'mountain', 'palm', 'sun', 'wave', 'rocket', 'frame', 'star'],
    'Retro': ['cassette', 'vinyl', 'tv', 'camera', 'star', 'heart', 'bolt', 'rainbow', 'face-cool', 'sparkles', 'badge-top', 'phone'],
    'Neon': ['bolt', 'star', 'heart', 'moon', 'music', 'gamepad', 'sparkles', 'fire', 'gem', 'face-cool', 'bubble-wow', 'crown'],
    'Frames': ['frame', 'heart', 'star', 'flower', 'sparkles', 'rainbow', 'cloud', 'gem', 'crown', 'leaf', 'moon', 'camera'],
    'Interface': ['play', 'bell', 'check', 'thumb', 'phone', 'bubble-hi', 'heart', 'star', 'shield', 'key', 'clock', 'badge-new'],
    'Gaming': ['gamepad', 'bolt', 'crown', 'star', 'trophy', 'rocket', 'gem', 'fire', 'shield', 'face-cool', 'badge-go', 'sparkles'],
    'Shapes': ['star', 'heart', 'cube', 'torus', 'gem', 'bolt', 'shield', 'cloud', 'sun', 'moon', 'sparkles', 'flower'],
    'Animal Meme': ['cat', 'dog', 'frog', 'owl', 'face-star', 'eyes', 'bubble-wow', 'bear', 'chick', 'penguin', 'bunny', 'bee'],
    'Black Friday': ['tag-sale', 'tag-off', 'gift', 'badge-hot', 'ribbon-best', 'star', 'bolt', 'fire', 'crown', 'sparkles', 'check', 'thumb'],
    'Pumpkin Spice': ['pumpkin', 'leaf', 'coffee', 'ghost', 'mushroom', 'candle-heart', 'moon', 'star', 'cupcake', 'candy', 'sparkles', 'owl'],
    'Vision Board': ['frame', 'sparkles', 'star', 'heart', 'bulb', 'key', 'rainbow', 'mountain', 'sun', 'check', 'gem', 'flower'],
    'Classic': ['star', 'heart', 'check', 'ribbon-top', 'medal', 'flower', 'sun', 'cloud', 'sparkles', 'crown', 'leaf', 'badge-top'],
    'Cyber': ['gamepad', 'bolt', 'rocket', 'planet', 'phone', 'tv', 'gem', 'sparkles', 'face-cool', 'shield', 'cube', 'star'],
    'NEW': ['badge-new', 'sparkles', 'star', 'gift', 'party', 'rocket', 'face-star', 'heart', 'bolt', 'rainbow', 'check', 'crown'],
    'Plog': ['camera', 'coffee', 'frame', 'flower', 'cat', 'sun', 'heart', 'pin', 'cupcake', 'leaf', 'sparkles', 'bubble-hi'],
    'Stylish': ['gem', 'crown', 'lips', 'heart', 'star', 'sparkles', 'flower', 'moon', 'ribbon-best', 'face-cool', 'key', 'frame'],
    'Food': ['pizza', 'burger', 'icecream', 'donut', 'coffee', 'cupcake', 'cake', 'strawberry', 'candy', 'heart', 'sparkles', 'face-happy'],
    'Christmas': ['tree', 'snowman', 'ornament', 'gift', 'snowflake', 'candy', 'star', 'bell', 'candle-heart', 'heart', 'sparkles', 'moon'],
}
# two pool-only aliases resolved to existing motifs with variant art
MOTIFS['paw-heart'] = lambda r: heart_path(60, 66, 34, '{c1}', f'stroke="{W}" stroke-width="5" stroke-linejoin="round"') + ''.join(
    f'<ellipse cx="{x}" cy="{y}" rx="9" ry="12" fill="{{c2}}"/>' for x, y in [(30, 34), (50, 24), (72, 24), (92, 34)])
MOTIFS['candle-heart'] = lambda r: (
    f'<rect x="44" y="52" width="32" height="52" rx="7" fill="{{c2}}" stroke="{W}" stroke-width="5"/>'
    f'<path d="M60 14 Q74 32 60 46 Q46 32 60 14 Z" fill="{{c1}}" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
    + heart_path(60, 80, 12, '{c3}'))

TARGET_BASES_PER_ROW = 10
PRO_ROWS = {'Vision Board', 'Pumpkin Spice'}

MOTIFS['cross-badge'] = lambda r: (
    f'<circle cx="60" cy="60" r="46" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
    f'<circle cx="60" cy="60" r="36" fill="none" stroke="{{c2}}" stroke-width="4" stroke-dasharray="7 6"/>'
    f'<path d="M44 44 L76 76 M76 44 L44 76" stroke="{W}" stroke-width="11" stroke-linecap="round"/>')
MOTIFS['pause-badge'] = lambda r: (
    f'<circle cx="60" cy="60" r="46" fill="{{c1}}" stroke="{W}" stroke-width="5"/>'
    f'<rect x="42" y="38" width="13" height="44" rx="6" fill="{W}"/>'
    f'<rect x="65" y="38" width="13" height="44" rx="6" fill="{W}"/>')

# Original 49 base id -> motif (same subject, detailed artwork).
ORIG_MOTIFS = {
    'smile': 'face-happy', 'wink': 'face-wink', 'heart-eyes': 'face-love',
    'cool': 'face-cool', 'arrow-right': 'arrow-curve', 'arrow-down': 'arrow-zig',
    'arrow-up': 'arrow-curve', 'arrow-curve': 'arrow-zig', 'star': 'star',
    'heart': 'heart', 'bolt': 'bolt', 'diamond': 'gem', 'ribbon': 'ribbon-top',
    'check-badge': 'check', 'medal': 'medal', 'bubble': 'bubble-hi',
    'bubble-exclaim': 'bubble-wow', 'thought': 'cloud', 'sun': 'sun',
    'leaf': 'leaf', 'flower': 'flower', 'wave': 'wave', 'burst': 'sparkles',
    'party-hat': 'party', 'balloon': 'balloon', 'check': 'check',
    'cross': 'cross-badge', 'play': 'play', 'pause': 'pause-badge',
    'cat': 'cat', 'dog': 'dog', 'butterfly': 'butterfly', 'bird': 'owl',
    'bee': 'bee', 'rabbit': 'bunny', 'subscribe-btn': 'ribbon-like',
    'follow-badge': 'ribbon-best', 'like-btn': 'thumb',
    'thanks-banner': 'ribbon-top', 'xmas-tree': 'tree', 'snowman': 'snowman',
    'gift-box': 'gift', 'candy-cane': 'candy', 'pizza': 'pizza',
    'coffee': 'coffee', 'burger': 'burger', 'ice-cream': 'icecream',
    'rainbow': 'rainbow', 'mushroom': 'mushroom',
}


def background(r):
    """Seeded backdrop so the same motif in two rows still differs."""
    kind = r.choice(['none', 'blob', 'circle', 'rays', 'ring', 'arch', 'dots'])
    if kind == 'blob':
        return (f'<path d="M60 8 Q104 14 110 58 Q114 102 66 112 Q18 116 12 66 Q8 20 60 8 Z" '
                f'fill="{{c2}}" opacity="0.35"/>')
    if kind == 'circle':
        return '<circle cx="60" cy="60" r="54" fill="{c2}" opacity="0.32"/>'
    if kind == 'ring':
        return ('<circle cx="60" cy="60" r="53" fill="none" stroke="{c2}" '
                'stroke-width="6" stroke-dasharray="10 8" opacity="0.8"/>')
    if kind == 'arch':
        return '<path d="M16 112 V56 A44 44 0 0 1 104 56 V112 Z" fill="{c2}" opacity="0.3"/>'
    if kind == 'rays':
        rays = ''.join(
            f'<path d="M60 60 L{60+58*math.cos(a):.0f} {60+58*math.sin(a):.0f} '
            f'L{60+58*math.cos(a+0.32):.0f} {60+58*math.sin(a+0.32):.0f} Z" fill="{{c2}}" opacity="0.28"/>'
            for a in [i * math.pi / 4 for i in range(8)])
        return rays
    if kind == 'dots':
        return ''.join(
            f'<circle cx="{x}" cy="{y}" r="4.5" fill="{{c2}}" opacity="0.75"/>'
            for x, y in [(16, 18), (104, 18), (16, 102), (104, 102), (60, 10), (10, 60), (110, 60)])
    return ''


def accessory(r):
    kind = r.choice(['sparkles', 'hearts', 'stars', 'none', 'sparkles'])
    if kind == 'sparkles':
        return sparkle(18, 22, 9, '{c2}') + sparkle(104, 96, 8, '{c3}')
    if kind == 'hearts':
        return heart_path(20, 24, 11, '{c2}') + heart_path(102, 98, 9, '{c3}')
    if kind == 'stars':
        return star_path(20, 24, 11, '{c2}') + star_path(102, 98, 9, '{c3}')
    return ''


def artwork(base_id, motif):
    r = rng_for(base_id)
    tilt = r.choice([-5, -3, 0, 0, 3, 5])
    # Seeded edge sparkles: guarantees no two bases share a template
    # even when the same motif serves two rows.
    edge = ''.join(
        sparkle(r.choice([10, 14, 106, 110]), r.randint(12, 108),
                r.randint(5, 9), r.choice(['{c2}', '{c3}']))
        for _ in range(2))
    inner = background(r) + MOTIFS[motif](r) + accessory(r) + edge
    if tilt:
        inner = f'<g transform="rotate({tilt} 60 60)">{inner}</g>'
    return svg(inner)


def slug(s):
    return s.lower().replace(' ', '-')


def main():
    with open(PATH) as f:
        data = json.load(f)
    bases = data['bases']
    by_id = {b['id']: b for b in bases}

    # 0) Regenerate the original 49 bases too (ids/names/rows/pro
    #    untouched; existing clips store their own SVG copy, so old
    #    projects keep their look). Trending/Food/Christmas open with
    #    these, and they were the flattest art in the catalog.
    for b in bases:
        motif = ORIG_MOTIFS.get(b['id'])
        if motif:
            b['svgTemplate'] = artwork(b['id'], motif)

    # 1) Regenerate artwork for the flat vx-st-* bases (ids/names/rows
    #    untouched). Motif = themed pool slot by position within row.
    vx = [b for b in bases if b['id'].startswith('vx-st-')]
    row_pos = {}
    for b in vx:
        row = b['rows'][0]
        i = row_pos.get(row, 0)
        row_pos[row] = i + 1
        pool = POOLS[row]
        b['svgTemplate'] = artwork(b['id'], pool[i % len(pool)])

    # 1b) Regenerate vx-st145 artwork deterministically (motif is in
    #     the id), so motif fixes land without renaming ids.
    for b in bases:
        if b['id'].startswith('vx-st145-'):
            for motif in sorted(MOTIFS, key=len, reverse=True):
                if f'-{motif}-' in b['id']:
                    b['svgTemplate'] = artwork(b['id'], motif)
                    break

    # 2) Top thin rows up to TARGET bases with new distinct motifs.
    added = 0
    for row, pool in POOLS.items():
        have = [b for b in bases if row in b['rows']]
        n = len(have)
        slot = row_pos.get(row, 0)
        while n < TARGET_BASES_PER_ROW:
            motif = pool[slot % len(pool)]
            slot += 1
            n += 1
            bid = f'vx-st145-{slug(row)}-{motif}-{n}'
            if bid in by_id:
                # deterministic re-generation keeps re-runs byte-identical
                # and lets motif fixes land without renaming ids.
                by_id[bid]['svgTemplate'] = artwork(bid, motif)
                continue
            name = f"{row} {motif.replace('-', ' ').title()} {n}"
            bases.append({
                'category': MOTIF_CATEGORY.get(motif, 'Symbols'),
                'id': bid,
                'name': name,
                'pro': row in PRO_ROWS,
                'rows': [row],
                'svgTemplate': artwork(bid, motif),
            })
            by_id[bid] = bases[-1]
            added += 1

    with open(PATH, 'w') as f:
        json.dump(data, f, indent=2, sort_keys=True)
        f.write('\n')

    rows = {}
    for b in bases:
        for row in b['rows']:
            rows[row] = rows.get(row, 0) + 1
    uniq = len({b['svgTemplate'] for b in bases})
    print(f'bases {len(bases)} (added {added}), unique templates {uniq}, '
          f'catalog {len(bases) * len(data["palettes"])}')
    print('row base counts:', dict(sorted(rows.items(), key=lambda kv: kv[1])))


if __name__ == '__main__':
    main()
