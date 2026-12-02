#!/usr/bin/env python3
"""HomeGym Pro visual asset generator (SVG source of truth).
Run from repo root:  python3 homegym/tools/build_assets.py
Writes every SVG under homegym/assets/. PNG rasters are made by render.js."""
import os, math, random

ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets')
LIME, LIME2, EMER, DEEP = '#B7FF00', '#D4FF3D', '#00D26A', '#0A2E14'

def w(path, svg):
    p = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w').write(svg)

FONT = "Inter, 'Inter Display', Arial, Helvetica, sans-serif"

# ---------- logo (house roof + HOMEGYM + PRO + swoosh) ----------
def logo(main='#FFFFFF', accent=LIME, roof=LIME, glow=True, bg=None, tag=False, vb=(0, 0, 520, 300)):
    g = ''
    defs = f'''<defs>
<linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{roof}"/><stop offset="1" stop-color="{EMER if roof == LIME else roof}"/></linearGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{main}"/><stop offset="1" stop-color="{main}" stop-opacity=".78"/></linearGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>'''
    f = ' filter="url(#gl)"' if glow else ''
    bgr = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{' '.join(map(str, vb))}" role="img" aria-label="HomeGym Pro">{defs}{bgr}
<g{f}>
<path d="M260 22 L418 128 L384 128 L260 46 L136 128 L102 128 Z" fill="url(#r)"/>
<path d="M260 46 L360 112 L336 112 L260 62 L184 112 L160 112 Z" fill="{roof}" opacity=".35"/>
<rect x="286" y="62" width="30" height="34" rx="3" fill="{roof}" opacity=".9"/>
<g fill="#050805"><rect x="291" y="67" width="9" height="10" rx="1"/><rect x="302" y="67" width="9" height="10" rx="1"/><rect x="291" y="79" width="9" height="10" rx="1"/><rect x="302" y="79" width="9" height="10" rx="1"/></g>
</g>
<text x="260" y="196" text-anchor="middle" font-family="{FONT}" font-weight="900" font-style="italic" font-size="78" letter-spacing="-2" fill="url(#t)" stroke="{main}" stroke-width="1.2" stroke-opacity=".5">HOMEGYM</text>
<g{f}>
<text x="318" y="262" text-anchor="middle" font-family="{FONT}" font-weight="900" font-style="italic" font-size="84" letter-spacing="-2" fill="{accent}">PRO</text>
<path d="M60 262 C 130 232, 190 238, 236 252 C 190 246, 130 250, 60 262 Z" fill="{accent}"/>
</g>
{'<text x="260" y="292" text-anchor="middle" font-family="' + FONT + '" font-weight="600" font-size="13" letter-spacing="4" fill="' + accent + '">YOUR HOME. YOUR FITNESS. YOUR PROGRESS.</text>' if tag else ''}
</svg>'''

w('branding/logos/logo-neon.svg', logo())
w('branding/logos/logo-white.svg', logo('#FFFFFF', '#FFFFFF', '#FFFFFF', glow=False))
w('branding/logos/logo-black.svg', logo('#000000', '#000000', '#000000', glow=False, bg='#FFFFFF'))
w('branding/logos/logo-emerald.svg', logo('#E6FFF1', EMER, EMER))
w('branding/logos/logo-neon-tagline.svg', logo(tag=True, vb=(0, 0, 520, 310)))
w('branding/watermarks/watermark.svg', logo(main='#FFFFFF', accent=LIME, glow=False).replace('<g>', '<g opacity=".08">', 1))

# ---------- app icon (rounded 3D tile, athletes silhouette, glossy rim) ----------
def athlete(x, y, s, flip=False, fill='#0b0f08', rim=LIME, female=False):
    """Stylised front-facing athlete bust: head, neck, traps, delts, chest, flexed arms holding dumbbells."""
    t = f'translate({x} {y}) scale({-s if flip else s} {s})'
    sh = 0.8 if female else 1.0
    gid = f'ag{int(x)}{int(y)}{"f" if flip else ""}'
    hair = ('<path d="M-17 -108 C-26 -118 -10 -132 6 -126 C22 -122 24 -104 18 -92 L30 -66 C22 -72 14 -76 12 -80Z" fill="#050805" stroke="%s" stroke-width="1.6" stroke-opacity=".7"/>' % rim) if female else ''
    return f'''<g transform="{t}"><defs>
<linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c3b17"/><stop offset=".45" stop-color="#0d1308"/><stop offset="1" stop-color="#030503"/></linearGradient>
<linearGradient id="{gid}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{rim}"/><stop offset=".35" stop-color="{rim}" stop-opacity=".15"/><stop offset="1" stop-color="{rim}" stop-opacity="0"/></linearGradient></defs>
<g fill="url(#{gid})" stroke="{rim}" stroke-opacity=".8" stroke-width="2.2" stroke-linejoin="round">
<rect x="-9" y="-80" width="18" height="22" rx="6"/>
<path d="M{-72*sh:.0f} -50 C-40 -68 -14 -62 -9 -60 L9 -60 C14 -62 40 -68 {72*sh:.0f} -50 C{86*sh:.0f} -28 {78*sh:.0f} 10 {62*sh:.0f} 32 L{54*sh:.0f} 110 L{-54*sh:.0f} 110 L{-62*sh:.0f} 32 C{-78*sh:.0f} 10 {-86*sh:.0f} -28 {-72*sh:.0f} -50Z"/>
<ellipse cx="0" cy="-96" rx="17" ry="22"/>
<path d="M{-70*sh:.0f} -48 C{-96*sh:.0f} -34 {-100*sh:.0f} 4 {-90*sh:.0f} 30 L{-70*sh:.0f} 26 C{-74*sh:.0f} 4 {-70*sh:.0f} -24 {-58*sh:.0f} -40Z"/>
<path d="M{70*sh:.0f} -48 C{96*sh:.0f} -34 {100*sh:.0f} 4 {90*sh:.0f} 30 L{70*sh:.0f} 26 C{74*sh:.0f} 4 {70*sh:.0f} -24 {58*sh:.0f} -40Z"/>
<path d="M{-90*sh:.0f} 28 C{-98*sh:.0f} 0 {-92*sh:.0f} -22 {-80*sh:.0f} -34 L{-66*sh:.0f} -24 C{-76*sh:.0f} -8 {-74*sh:.0f} 8 {-72*sh:.0f} 24Z"/>
<path d="M{90*sh:.0f} 28 C{98*sh:.0f} 0 {92*sh:.0f} -22 {80*sh:.0f} -34 L{66*sh:.0f} -24 C{76*sh:.0f} -8 {74*sh:.0f} 8 {72*sh:.0f} 24Z"/>
</g>{hair}
<g fill="url(#{gid})" stroke="{rim}" stroke-opacity=".9" stroke-width="2">
<rect x="{-122*sh:.0f}" y="-46" width="14" height="30" rx="5"/><rect x="{-108*sh:.0f}" y="-35" width="30" height="8" rx="3" fill="{rim}" fill-opacity=".75"/>
<rect x="{-84*sh:.0f}" y="-46" width="14" height="30" rx="5"/>
<rect x="{108*sh:.0f}" y="-46" width="14" height="30" rx="5"/><rect x="{78*sh:.0f}" y="-35" width="30" height="8" rx="3" fill="{rim}" fill-opacity=".75"/>
<rect x="{70*sh:.0f}" y="-46" width="14" height="30" rx="5"/></g>
<g fill="none" stroke="{rim}" stroke-linecap="round" stroke-opacity=".38" stroke-width="2.2">
<path d="M0 -58 L0 -10M-34 -34 C-20 -22 -8 -20 0 -24M34 -34 C20 -22 8 -20 0 -24"/><path d="M-22 6h44M-22 28h44M-22 50h44M0 4 V70"/></g>
<path d="M{-70*sh:.0f} -50 C-40 -68 -14 -62 -9 -60 L-9 -50 C-30 -54 -50 -46 {-62*sh:.0f} -34Z" fill="url(#{gid}r)" opacity=".55"/>
<ellipse cx="-6" cy="-102" rx="5" ry="9" fill="#fff" opacity=".12"/></g>'''

def icon(size=1024, full_bleed=False, simple=False):
    r = 0 if full_bleed else 220
    clip = '' if full_bleed else f'<clipPath id="c"><rect x="56" y="56" width="912" height="912" rx="{r}"/></clipPath>'
    inner = f'''
<rect width="1024" height="1024" fill="#000"/>
<g clip-path="url(#c)">
<rect x="56" y="56" width="912" height="912" fill="url(#bg)"/>
<circle cx="512" cy="430" r="430" fill="url(#halo)"/>
<path d="M512 150 L800 350 L740 350 L512 192 L284 350 L224 350Z" fill="url(#roof)" filter="url(#gl)"/>
<rect x="560" y="200" width="46" height="52" rx="5" fill="{LIME}"/>
<g fill="#050805"><rect x="568" y="208" width="14" height="16"/><rect x="586" y="208" width="14" height="16"/><rect x="568" y="228" width="14" height="16"/><rect x="586" y="228" width="14" height="16"/></g>
{'' if simple else athlete(380, 600, 2.1) + athlete(650, 620, 1.9, flip=True, female=True)}
<path d="M56 700 C 300 640, 724 640, 968 700 L968 968 L56 968Z" fill="#030503" opacity=".92"/>
<path d="M90 744 C 330 690, 700 690, 934 744" fill="none" stroke="url(#sw)" stroke-width="10" stroke-linecap="round" filter="url(#gl)"/>
<text x="512" y="812" text-anchor="middle" font-family="{FONT}" font-weight="900" font-style="italic" font-size="132" letter-spacing="-4" fill="#fff">HOMEGYM</text>
<text x="590" y="926" text-anchor="middle" font-family="{FONT}" font-weight="900" font-style="italic" font-size="134" letter-spacing="-4" fill="{LIME}" filter="url(#gl)">PRO</text>
<path d="M56 56 H968 V380 C 700 300, 320 300, 56 380Z" fill="url(#gloss)"/>
</g>
{'' if full_bleed else f'<rect x="56" y="56" width="912" height="912" rx="{r}" fill="none" stroke="url(#rim)" stroke-width="14" filter="url(#gl)"/><rect x="74" y="74" width="876" height="876" rx="{r-16}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="3"/>'}
'''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}">
<defs>{clip}
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d2a10"/><stop offset=".55" stop-color="#050a04"/><stop offset="1" stop-color="#000"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="{LIME}" stop-opacity=".55"/><stop offset=".5" stop-color="{EMER}" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="roof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME2}"/><stop offset="1" stop-color="{EMER}"/></linearGradient>
<linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="{EMER}" stop-opacity="0"/><stop offset=".25" stop-color="{LIME}"/><stop offset=".75" stop-color="{LIME}"/><stop offset="1" stop-color="{EMER}" stop-opacity="0"/></linearGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME2}"/><stop offset=".5" stop-color="{EMER}"/><stop offset="1" stop-color="{LIME}"/></linearGradient>
<filter id="gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>{inner}</svg>'''

w('branding/app-icons/app-icon.svg', icon())                      # iOS master (OS rounds it; we ship rounded preview)
w('branding/app-icons/ios-icon-full-bleed.svg', icon(full_bleed=True))  # iOS 1024 no rounding
w('branding/app-icons/android-adaptive-foreground.svg', icon(simple=True, full_bleed=True).replace('<rect width="1024" height="1024" fill="#000"/>', '').replace('<rect x="56" y="56" width="912" height="912" fill="url(#bg)"/>', ''))
w('branding/app-icons/android-adaptive-background.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><radialGradient id="a" cx=".5" cy=".4"><stop offset="0" stop-color="#14401a"/><stop offset=".6" stop-color="#040a04"/><stop offset="1" stop-color="#000"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#a)"/></svg>''')

# ---------- textures ----------
def hexgrid(wd, ht, r=34, stroke=LIME, op=.18, fade=True):
    h = r * math.sqrt(3)
    out = []
    row = 0
    y = 0
    while y < ht + h:
        x = (r * 1.5) * (row % 2)
        while x < wd + r * 3:
            pts = ' '.join(f'{x + r * math.cos(math.radians(60 * i)):.1f},{y + r * math.sin(math.radians(60 * i)):.1f}' for i in range(6))
            out.append(f'<polygon points="{pts}"/>')
            x += r * 3
        y += h / 2
        row += 1
    mask = '<mask id="m"><rect width="100%" height="100%" fill="url(#f)"/></mask>' if fade else ''
    fd = '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' if fade else ''
    return f'<defs>{fd}{mask}</defs><g fill="none" stroke="{stroke}" stroke-opacity="{op}" stroke-width="1.2" {"mask=\"url(#m)\"" if fade else ""}>{"".join(out)}</g>'

w('textures/hex-lime.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">{hexgrid(800, 800, 36, op=.5)}</svg>')

random.seed(7)
def particles(wd, ht, n=70):
    s = ''
    for _ in range(n):
        x, y = random.uniform(0, wd), random.uniform(0, ht)
        r = random.choice([.8, 1, 1.2, 1.6, 2.2])
        s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{random.choice([LIME, LIME2, "#fff", EMER])}" opacity="{random.uniform(.25, .9):.2f}"/>'
    return s

w('textures/particles.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1600">{particles(800, 1600, 120)}</svg>')

# ---------- backgrounds ----------
def bg(name, variant, wd=780, ht=1688):
    base = f'''<defs>
<radialGradient id="g1" cx="{variant["cx"]}" cy="{variant["cy"]}" r="{variant["r"]}"><stop offset="0" stop-color="{LIME}" stop-opacity="{variant["a"]}"/><stop offset=".35" stop-color="{EMER}" stop-opacity="{variant["a"]/2.6:.2f}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="g2" cx="{variant["cx2"]}" cy="{variant["cy2"]}" r=".55"><stop offset="0" stop-color="{EMER}" stop-opacity=".30"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME}" stop-opacity="0"/><stop offset=".5" stop-color="{LIME}" stop-opacity=".55"/><stop offset="1" stop-color="{LIME}" stop-opacity="0"/></linearGradient>
<filter id="bl"><feGaussianBlur stdDeviation="14"/></filter>
</defs>
<rect width="{wd}" height="{ht}" fill="#000"/>
<rect width="{wd}" height="{ht}" fill="url(#g2)"/>
<rect width="{wd}" height="{ht}" fill="url(#g1)"/>'''
    extra = variant.get('extra', '')
    hx = f'<g transform="translate({variant.get("hx",0)} {variant.get("hy",0)})" opacity="{variant.get("ho",.9)}">{hexgrid(wd, int(ht*.55), 38, op=.5)}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wd} {ht}" preserveAspectRatio="xMidYMid slice">{base}{hx}{extra}{particles(wd, ht, 55)}</svg>'

def sweep(y0, amp, op=.7, sw=3):
    return (f'<path d="M-40 {y0} C 200 {y0-amp}, 520 {y0+amp}, 820 {y0-amp/2}" fill="none" stroke="{LIME}" stroke-opacity="{op}" stroke-width="{sw}" filter="url(#bl)"/>'
            f'<path d="M-40 {y0} C 200 {y0-amp}, 520 {y0+amp}, 820 {y0-amp/2}" fill="none" stroke="{LIME2}" stroke-opacity="{min(1, op+.2)}" stroke-width="1.6"/>')

def diag(x, op=.5):
    return f'<path d="M{x} 0 L{x+260} 0 L{x-380} 1688 L{x-640} 1688Z" fill="url(#beam)" opacity="{op}"/>'

def house_outline(cx, cy, s, op=.5):
    return (f'<g transform="translate({cx} {cy}) scale({s})" fill="none" stroke="{LIME}" stroke-opacity="{op}" stroke-width="3" stroke-linejoin="round">'
            f'<path d="M-160 40 L0 -90 L160 40 M-120 30 L-120 150 L120 150 L120 30"/><rect x="-30" y="60" width="60" height="90"/></g>')

BGS = {
 'splash/splash-bg':        dict(cx='.5', cy='.42', r='.7', a=.62, cx2='.5', cy2='.9', hx=0, hy=500, extra=diag(480, .45) + sweep(1300, 130, .8, 4)),
 'authentication/auth-bg':  dict(cx='.2', cy='.15', r='.8', a=.38, cx2='.9', cy2='.8', hx=0, hy=-40, extra=diag(520, .35) + sweep(1420, 90, .55, 3)),
 'dashboard/dashboard-bg':  dict(cx='.5', cy='.0', r='.75', a=.30, cx2='.5', cy2='1', hx=0, hy=-120, ho=.5, extra=sweep(1500, 70, .35, 2)),
 'workouts/workout-bg':     dict(cx='.85', cy='.2', r='.8', a=.34, cx2='.1', cy2='.9', hx=0, hy=700, extra=diag(640, .4) + house_outline(380, 1240, 1.5, .25)),
 'analytics/analytics-bg':  dict(cx='.5', cy='.5', r='.9', a=.20, cx2='.9', cy2='.1', hx=0, hy=0, ho=.45, extra=sweep(1250, 160, .25, 2)),
 'onboarding/onboarding-bg':dict(cx='.7', cy='.3', r='.75', a=.40, cx2='.1', cy2='.8', hx=0, hy=380, extra=diag(420, .4) + sweep(1480, 100, .6, 3)),
 'ai/ai-coach-bg':          dict(cx='.5', cy='.28', r='.55', a=.55, cx2='.5', cy2='.9', hx=0, hy=100, extra=f'<circle cx="390" cy="470" r="250" fill="none" stroke="{LIME}" stroke-opacity=".25" stroke-width="2"/><circle cx="390" cy="470" r="330" fill="none" stroke="{EMER}" stroke-opacity=".2" stroke-width="2"/><circle cx="390" cy="470" r="410" fill="none" stroke="{LIME}" stroke-opacity=".1" stroke-width="2"/>'),
}
for k, v in BGS.items():
    w(f'backgrounds/{k}.svg', bg(k, v))

# wallpaper (reference: portrait art with athletes + roof logo)
w('wallpapers/wallpaper.svg', bg('wp', BGS['splash/splash-bg']).replace('</svg>', '') +
  athlete(250, 1130, 3.0) + athlete(540, 1160, 2.7, flip=True, female=True) +
  f'<rect y="1380" width="780" height="308" fill="#000" opacity=".85"/><path d="M0 1380 C 250 1330, 540 1330, 780 1380" stroke="{LIME}" stroke-width="3" fill="none"/>' +
  '</svg>')

# ---------- navigation icons (24px line icons, stroke currentColor) ----------
NAV = {
 'home':     '<path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5"/>',
 'workouts': '<path d="M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12"/>',
 'progress': '<path d="M3 17l5-6 4 3 5-8 4 4"/><path d="M3 21h18"/>',
 'coach':    '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
 'profile':  '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c.9-4 4-5.6 7.5-5.6s6.6 1.6 7.5 5.6"/>',
 'bell':     '<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
 'gear':     '<circle cx="12" cy="12" r="3"/><path d="M12 3l1.6 2.4 2.8-.6.9 2.7 2.6 1.2-.8 2.7 1.7 2.3-2 2 .2 2.8-2.8.5-1.5 2.4-2.6-1.2-2.6 1.2-1.5-2.4-2.8-.5.2-2.8-2-2 1.7-2.3-.8-2.7L5.7 7.5l.9-2.7 2.8.6z"/>',
 'arrow':    '<path d="M7 17 17 7M9 7h8v8"/>',
 'back':     '<path d="M15 5l-7 7 7 7M8 12h12"/>',
 'play':     '<path d="M8 5.5v13l11-6.5z"/>',
 'pause':    '<path d="M8 5v14M16 5v14"/>',
 'flame':    '<path d="M12 21c-4 0-6.5-2.8-6.5-6.2 0-3.6 3-5.6 3.8-9.3 2.6 1.3 4 3.7 4.2 6 1-.6 1.6-1.6 1.7-2.8 1.6 1.6 2.3 3.4 2.3 5.4 0 3.9-2.5 6.9-5.5 6.9z"/>',
 'clock':    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>',
 'check':    '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 'apple':    '<path d="M12 8c-3-2.4-7 .2-6.2 5 .5 3.6 2.8 7 6.2 7s5.7-3.4 6.2-7C19 8.2 15 5.6 12 8zM12 8c0-2 .8-3.4 2.4-4"/>',
 'drop':     '<path d="M12 3.5c3.4 4.3 6 7.1 6 10.3a6 6 0 0 1-12 0c0-3.2 2.6-6 6-10.3z"/>',
 'crown':    '<path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-1.5 11h-14z"/>',
 'moon':     '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
 'send':     '<path d="M4 12 20 4l-5 16-3.2-6.2z"/>',
 'mic':      '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
 'lock':     '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
 'mail':     '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7.5l8 6 8-6"/>',
 'search':   '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
 'download': '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
 'shield':   '<path d="M12 3 5 6v5.5c0 4.3 2.8 7.6 7 9 4.2-1.4 7-4.7 7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
}
for k, v in NAV.items():
    w(f'navigation-icons/{k}.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#B7FF00" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{v}</svg>')

# ---------- achievement badges (hex medallions with glow) ----------
def badge(sym, c1=LIME, c2=EMER):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"><defs>
<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>
<radialGradient id="f" cx=".5" cy=".35"><stop offset="0" stop-color="#1c2a10"/><stop offset="1" stop-color="#050805"/></radialGradient>
<filter id="g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g filter="url(#g)"><path d="M100 10 L180 55 L180 145 L100 190 L20 145 L20 55Z" fill="url(#f)" stroke="url(#m)" stroke-width="6" stroke-linejoin="round"/></g>
<path d="M100 28 L164 64 L164 136 L100 172 L36 136 L36 64Z" fill="none" stroke="{c1}" stroke-opacity=".3" stroke-width="2"/>
<path d="M30 60 L100 20 L170 60 L170 80 Q100 55 30 90Z" fill="#fff" opacity=".07"/>
<g transform="translate(100 100)" fill="none" stroke="url(#m)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" filter="url(#g)">{sym}</g></svg>'''
SYM = {
 'first-workout':  '<path d="M-26 -10v20M-16 -22v44M16 -22v44M26 -10v20M-16 0h32"/>',
 'streak-7':       '<path d="M0 36c-22 0-34-15-34-33 0-20 16-30 20-50 14 7 21 20 22 32 5-3 9-9 9-15 9 9 12 19 12 29 0 20-14 37-29 37z"/>',
 'programme-done': '<path d="M-28 -30h56v22c0 18-12 28-28 28s-28-10-28-28zM-28 -22h-14c0 14 6 22 18 22M28 -22h14c0 14-6 22-18 22M0 20v18M-16 40h32"/>',
 'consistency':    '<circle r="34"/><path d="M-16 0l11 12 22-24"/>',
 'early-bird':     '<path d="M-36 20h72M-26 20a26 26 0 0 1 52 0M0 -34v-8M-30 -22l-6-6M30 -22l6-6"/>',
 'hydration':      '<path d="M0 -40c18 22 32 36 32 54a32 32 0 0 1-64 0c0-18 14-32 32-54z"/>',
}
for k, v in SYM.items():
    w(f'achievements/{k}.svg', badge(v))
w('achievements/locked.svg', badge('<rect x="-22" y="-8" width="44" height="34" rx="6"/><path d="M-14 -8v-10a14 14 0 0 1 28 0v10"/>', '#4a5340', '#2a3024'))

# ---------- illustrations ----------
w('illustrations/athletes-duo.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 0 900 760"><defs>
<radialGradient id="h" cx=".5" cy=".45"><stop offset="0" stop-color="{LIME}" stop-opacity=".6"/><stop offset=".5" stop-color="{EMER}" stop-opacity=".15"/><stop offset="1" stop-opacity="0"/></radialGradient>
<filter id="g"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<ellipse cx="350" cy="380" rx="420" ry="360" fill="url(#h)"/>{athlete(215, 500, 2.5)}{athlete(500, 530, 2.3, flip=True, female=True)}
<path d="M30 700 C 220 660, 480 660, 670 700" stroke="{LIME}" stroke-width="5" fill="none" filter="url(#g)"/></svg>''')

w('illustrations/dumbbell-3d.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><defs>
<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6a3a"/><stop offset=".45" stop-color="#1b2410"/><stop offset="1" stop-color="#050805"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ffb0"/><stop offset=".5" stop-color="{LIME}"/><stop offset="1" stop-color="#4d7a00"/></linearGradient>
<filter id="g" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<ellipse cx="200" cy="200" rx="170" ry="12" fill="{LIME}" opacity=".25" filter="url(#g)"/>
<rect x="110" y="98" width="180" height="24" rx="12" fill="url(#b)"/>
<g filter="url(#g)"><rect x="40" y="40" width="46" height="140" rx="14" fill="url(#m)" stroke="{LIME}" stroke-opacity=".7" stroke-width="2"/><rect x="86" y="62" width="26" height="96" rx="9" fill="url(#m)" stroke="{LIME}" stroke-opacity=".5" stroke-width="2"/>
<rect x="314" y="40" width="46" height="140" rx="14" fill="url(#m)" stroke="{LIME}" stroke-opacity=".7" stroke-width="2"/><rect x="288" y="62" width="26" height="96" rx="9" fill="url(#m)" stroke="{LIME}" stroke-opacity=".5" stroke-width="2"/></g>
<path d="M52 52h22M326 52h22" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/></svg>''')

w('illustrations/orb-ai.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs>
<radialGradient id="o" cx=".38" cy=".32"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="#e5ff9a"/><stop offset=".5" stop-color="{LIME}"/><stop offset=".85" stop-color="#0a7a3a"/><stop offset="1" stop-color="#03200e"/></radialGradient>
<radialGradient id="h"><stop offset="0" stop-color="{LIME}" stop-opacity=".55"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>
<circle cx="150" cy="150" r="148" fill="url(#h)"/><circle cx="150" cy="150" r="82" fill="url(#o)"/>
<ellipse cx="128" cy="112" rx="34" ry="20" fill="#fff" opacity=".35" transform="rotate(-28 128 112)"/>
<circle cx="150" cy="150" r="108" fill="none" stroke="{LIME}" stroke-opacity=".4" stroke-width="1.5"/><circle cx="150" cy="150" r="130" fill="none" stroke="{EMER}" stroke-opacity=".3" stroke-width="1.5" stroke-dasharray="4 8"/></svg>''')

# ---------- subscription promo art ----------
w('illustrations/premium-promo.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 380"><defs>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16300c"/><stop offset="1" stop-color="#030603"/></linearGradient>
<radialGradient id="h" cx=".8" cy=".2"><stop offset="0" stop-color="{LIME}" stop-opacity=".75"/><stop offset="1" stop-opacity="0"/></radialGradient>
<filter id="g"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="700" height="380" rx="36" fill="url(#c)"/><rect width="700" height="380" rx="36" fill="url(#h)"/>
<g opacity=".6">{hexgrid(700, 380, 30, op=.7)}</g>
<rect x="1.5" y="1.5" width="697" height="377" rx="35" fill="none" stroke="{LIME}" stroke-opacity=".5" stroke-width="2"/>
<g transform="translate(560 190) scale(2.3)" filter="url(#g)" fill="none" stroke="{LIME}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M-40 -18l24 22 16-40 16 40 24-22-8 56h-64z"/></g>
<text x="44" y="120" font-family="{FONT}" font-weight="900" font-style="italic" font-size="54" fill="#fff">GO PREMIUM</text>
<text x="44" y="170" font-family="{FONT}" font-weight="600" font-size="22" fill="{LIME}">Advanced analytics. Full library. AI coaching.</text></svg>''')

print('assets built')

import urllib.parse
css = ['/* generated by build_assets.py: inline SVG masks (file:// safe) */']
for k, v in NAV.items():
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{v}</svg>'
    css.append(f'.i-{k}{{--m:url("data:image/svg+xml,{urllib.parse.quote(svg)}")}}')
open(os.path.join(ROOT, '..', 'css', 'icons.css'), 'w').write('\n'.join(css))
