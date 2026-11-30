"""Drawn pictures for the Mula Pride website (plain SVG, no outside files). Used by build.py."""
R, G, BG, P1, P2, LN, MU = '#f2222e', '#19d160', '#0b0b0e', '#14141a', '#1b1b23', '#2a2a34', '#8a8a96'

def _wrap(vb, body, label, defs=''):
    return ('<svg class="vis" viewBox="%s" role="img" aria-label="%s"><defs>'
            '<linearGradient id="gR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4a54"/><stop offset="1" stop-color="#b3101a"/></linearGradient>'
            '<linearGradient id="gG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3be883"/><stop offset="1" stop-color="#0e8a40"/></linearGradient>'
            '<linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '%s</defs>%s</svg>') % (vb, label, P2, P1, defs, body)

def _bar(x, y, w, c=LN, h=8, r=4, o=1):
    return '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" opacity="%s"/>' % (x, y, w, h, r, c, o)

def website():
    b = '<rect x="20" y="20" width="520" height="340" rx="18" fill="url(#gP)" stroke="%s"/>' % LN
    b += '<circle cx="42" cy="42" r="5" fill="%s"/><circle cx="60" cy="42" r="5" fill="#e8b830"/><circle cx="78" cy="42" r="5" fill="%s"/>' % (R, G)
    b += '<rect x="110" y="32" width="300" height="20" rx="10" fill="%s"/>' % BG + _bar(124, 38, 120, MU, 8, 4, .5)
    b += '<line x1="20" y1="64" x2="540" y2="64" stroke="%s"/>' % LN
    # page: nav
    b += '<circle cx="48" cy="86" r="9" fill="url(#gR)"/>' + _bar(64, 83, 60, '#fff', 7, 3, .8)
    for i, x in enumerate([330, 372, 414, 456]):
        b += _bar(x, 83, 30, MU, 6, 3, .6)
    b += '<rect x="486" y="76" width="36" height="20" rx="10" fill="url(#gR)"/>'
    # hero
    b += _bar(44, 126, 210, '#fff', 16, 6, .92) + _bar(44, 150, 150, '#fff', 16, 6, .92) + _bar(44, 174, 100, G, 16, 6)
    b += _bar(44, 206, 200, MU, 7, 3, .6) + _bar(44, 220, 170, MU, 7, 3, .6)
    b += '<rect x="44" y="244" width="92" height="28" rx="14" fill="url(#gR)"/><rect x="146" y="244" width="78" height="28" rx="14" fill="none" stroke="%s"/>' % LN
    b += '<rect x="290" y="112" width="230" height="170" rx="16" fill="%s" stroke="%s"/>' % (BG, LN)
    b += '<path d="M290 250 L350 200 L400 232 L450 168 L520 222 V266 a16 16 0 0 1 -16 16 H306 a16 16 0 0 1 -16 -16Z" fill="%s" opacity=".85"/>' % G
    b += '<path d="M290 270 L360 226 L420 256 L470 214 L520 246 V266 a16 16 0 0 1 -16 16 H306 a16 16 0 0 1 -16 -16Z" fill="%s" opacity=".9"/>' % R
    b += '<circle cx="470" cy="148" r="16" fill="#fff" opacity=".9"/>'
    # cards
    for i, x in enumerate([44, 164, 284]):
        b += '<rect x="%s" y="298" width="108" height="46" rx="10" fill="%s" stroke="%s"/>' % (x, P2, LN)
        b += '<circle cx="%s" cy="321" r="9" fill="%s" opacity=".9"/>' % (x + 20, [R, G, R][i]) + _bar(x + 38, 314, 52, '#fff', 6, 3, .7) + _bar(x + 38, 326, 36, MU, 5, 2.5, .6)
    # phone overlay
    b += '<g transform="translate(404 150)"><rect x="0" y="0" width="118" height="206" rx="20" fill="%s" stroke="#3a3a46" stroke-width="2"/><rect x="8" y="14" width="102" height="178" rx="12" fill="%s"/>' % ('#000', P1)
    b += '<circle cx="59" cy="8" r="2.5" fill="#222"/>' + _bar(16, 24, 60, '#fff', 8, 4, .9) + _bar(16, 40, 86, G, 8, 4) + _bar(16, 56, 70, MU, 5, 2.5, .6)
    b += '<rect x="16" y="76" width="86" height="54" rx="8" fill="%s"/><path d="M16 118 L40 100 L60 112 L80 90 L102 106 V122 a8 8 0 0 1 -8 8 H24 a8 8 0 0 1 -8 -8Z" fill="%s"/>' % (BG, R)
    b += '<rect x="16" y="140" width="86" height="22" rx="11" fill="url(#gR)"/>' + _bar(16, 170, 60, MU, 5, 2.5, .6) + '</g>'
    return _wrap('0 0 560 380', b, 'Drawing of a website on a laptop screen and the same site on a phone')

def apps():
    b = '<rect x="30" y="40" width="500" height="300" rx="30" fill="%s" opacity=".5"/>' % P1
    b += '<circle cx="280" cy="190" r="140" fill="%s" opacity=".08"/><circle cx="280" cy="190" r="100" fill="%s" opacity=".08"/>' % (R, G)

    def phone(x, y, rot, accent, title):
        s = '<g transform="translate(%s %s) rotate(%s)"><rect width="150" height="290" rx="26" fill="#000" stroke="#3a3a46" stroke-width="2"/><rect x="9" y="18" width="132" height="254" rx="16" fill="%s"/>' % (x, y, rot, BG)
        s += '<rect x="56" y="8" width="38" height="6" rx="3" fill="#222"/>' + _bar(20, 32, 70, '#fff', 9, 4, .92) + _bar(20, 48, 44, accent, 7, 3.5)
        for i in range(4):
            cx = 20 + (i % 2) * 58; cy = 70 + (i // 2) * 62
            s += '<rect x="%s" y="%s" width="52" height="54" rx="10" fill="%s" stroke="%s"/>' % (cx, cy, P2, LN)
            s += '<circle cx="%s" cy="%s" r="9" fill="%s" opacity="%s"/>' % (cx + 14, cy + 16, [accent, '#fff', accent, '#fff'][i], [1, .85, .8, .5][i]) + _bar(cx + 8, cy + 34, 34, MU, 5, 2.5, .6)
        s += '<rect x="20" y="202" width="112" height="28" rx="14" fill="%s"/>' % accent + _bar(52, 214, 48, '#fff', 5, 2.5, .95)
        s += '<rect x="20" y="238" width="112" height="22" rx="8" fill="%s" stroke="%s"/>' % (P1, LN) + '</g>'
        return s
    b += phone(110, 56, -7, G, 'Retail') + phone(300, 36, 6, R, 'Hospitality')
    # floating chips
    b += '<g><rect x="40" y="260" width="124" height="40" rx="20" fill="%s" stroke="%s"/><circle cx="62" cy="280" r="9" fill="%s"/>' % (P2, LN, G) + _bar(78, 273, 60, '#fff', 6, 3, .8) + _bar(78, 284, 40, MU, 5, 2.5, .6) + '</g>'
    b += '<g><rect x="400" y="110" width="124" height="40" rx="20" fill="%s" stroke="%s"/><circle cx="422" cy="130" r="9" fill="%s"/>' % (P2, LN, R) + _bar(438, 123, 60, '#fff', 6, 3, .8) + _bar(438, 134, 40, MU, 5, 2.5, .6) + '</g>'
    b += '<g><rect x="420" y="268" width="96" height="36" rx="18" fill="%s" stroke="%s"/><path d="M438 286 l7 7 l13 -14" stroke="%s" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' % (P2, LN, G) + _bar(466, 282, 36, MU, 6, 3, .7) + '</g>'
    return _wrap('0 0 560 380', b, 'Drawing of two phones showing app screens with tiles and buttons')

def software():
    b = '<rect x="16" y="20" width="528" height="330" rx="18" fill="url(#gP)" stroke="%s"/>' % LN
    b += '<rect x="16" y="20" width="96" height="330" rx="18" fill="%s"/><rect x="96" y="20" width="16" height="330" fill="%s"/>' % (BG, BG)
    b += '<circle cx="42" cy="48" r="10" fill="url(#gR)"/>' + _bar(58, 44, 40, '#fff', 7, 3, .8)
    for i in range(6):
        b += '<rect x="28" y="%s" width="72" height="22" rx="8" fill="%s"/>' % (84 + i * 34, '#1d1d26' if i == 0 else 'none') + '<circle cx="42" cy="%s" r="5" fill="%s"/>' % (95 + i * 34, G if i == 0 else MU) + _bar(54, 92 + i * 34, 38, '#fff' if i == 0 else MU, 6, 3, .8 if i == 0 else .5)
    # kpis
    for i, (x, c) in enumerate([(128, G), (236, R), (344, G)]):
        b += '<rect x="%s" y="40" width="96" height="62" rx="12" fill="%s" stroke="%s"/>' % (x, P2, LN) + _bar(x + 12, 52, 40, MU, 6, 3, .6) + _bar(x + 12, 68, 56, c, 14, 5) + '<path d="M%s 94 q10 -10 20 -2 t20 -6" stroke="%s" stroke-width="2" fill="none"/>' % (x + 52, c)
    b += '<rect x="452" y="40" width="80" height="62" rx="12" fill="url(#gR)"/>' + _bar(464, 54, 40, '#fff', 7, 3, .9) + _bar(464, 70, 56, '#fff', 12, 5)
    # chart
    b += '<rect x="128" y="116" width="250" height="120" rx="14" fill="%s" stroke="%s"/>' % (P2, LN)
    for i, h in enumerate([40, 62, 48, 80, 66, 92, 74, 100]):
        b += '<rect x="%s" y="%s" width="18" height="%s" rx="4" fill="%s" opacity="%s"/>' % (146 + i * 28, 222 - h, h, G if i % 2 else R, .95)
    b += '<path d="M142 190 C 180 160 210 200 250 150 S 330 130 366 138" stroke="#fff" stroke-width="2.5" fill="none" opacity=".85"/>'
    # donut
    b += '<rect x="392" y="116" width="140" height="120" rx="14" fill="%s" stroke="%s"/><circle cx="462" cy="176" r="34" fill="none" stroke="%s" stroke-width="14"/>' % (P2, LN, LN)
    b += '<circle cx="462" cy="176" r="34" fill="none" stroke="%s" stroke-width="14" stroke-dasharray="130 214" transform="rotate(-90 462 176)"/>' % G
    b += '<circle cx="462" cy="176" r="34" fill="none" stroke="%s" stroke-width="14" stroke-dasharray="52 214" stroke-dashoffset="-134" transform="rotate(-90 462 176)"/>' % R
    # table
    b += '<rect x="128" y="250" width="404" height="88" rx="14" fill="%s" stroke="%s"/>' % (P2, LN)
    for i in range(3):
        y = 264 + i * 24
        b += '<circle cx="148" cy="%s" r="6" fill="%s"/>' % (y + 4, [G, R, G][i]) + _bar(164, y, 90, '#fff', 7, 3, .7) + _bar(290, y, 60, MU, 7, 3, .5) + _bar(390, y, 50, MU, 7, 3, .5) + '<rect x="470" y="%s" width="44" height="14" rx="7" fill="%s" opacity=".85"/>' % (y - 3, [G, R, G][i])
    # code window
    b += '<g transform="translate(330 270) rotate(-3)"><rect width="220" height="96" rx="12" fill="#07070a" stroke="#3a3a46" stroke-width="1.5"/><circle cx="14" cy="13" r="4" fill="%s"/><circle cx="28" cy="13" r="4" fill="#e8b830"/><circle cx="42" cy="13" r="4" fill="%s"/>' % (R, G)
    for i, (x, w, c) in enumerate([(14, 40, R), (60, 70, '#fff'), (14, 24, G), (44, 90, MU), (14, 56, '#e8b830'), (76, 60, '#fff'), (14, 80, G)]):
        b += _bar(x + (0 if i in (0, 2, 4, 6) else 12), 30 + i * 9, w, c, 5, 2.5, .9 if c != MU else .6)
    b += '</g>'
    return _wrap('0 0 560 380', b, 'Drawing of a business dashboard with charts, a data table and a window of code')

# ---- smaller pictures (one for each of the other services) ----
def _frame(body, label):
    return _wrap('0 0 560 380', '<rect x="20" y="30" width="520" height="320" rx="22" fill="url(#gP)" stroke="%s"/>' % LN + body, label)

def consult():
    b = '<path d="M60 290 C 140 290 150 170 240 190 S 340 280 420 200 S 480 110 510 120" stroke="%s" stroke-width="3" stroke-dasharray="3 10" stroke-linecap="round" fill="none"/>' % MU
    pts = [(78, 288, R, 'Review'), (244, 190, G, 'Plan'), (400, 214, R, 'Build'), (506, 122, G, 'Grow')]
    for x, y, c, t in pts:
        b += '<circle cx="%s" cy="%s" r="16" fill="%s" opacity=".18"/><circle cx="%s" cy="%s" r="9" fill="%s"/>' % (x, y, c, x, y, c) + '<rect x="%s" y="%s" width="64" height="24" rx="12" fill="%s" stroke="%s"/>' % (x - 32, y + 22, P2, LN) + _bar(x - 20, y + 31, 40, '#fff', 6, 3, .8)
    b += '<path d="M506 100 v-34 l30 8 l-30 10" fill="%s"/><line x1="506" y1="108" x2="506" y2="62" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' % G
    b += '<rect x="52" y="56" width="150" height="70" rx="12" fill="%s" stroke="%s"/>' % (P2, LN) + _bar(66, 72, 80, '#fff', 7, 3, .8)
    for i, h in enumerate([20, 32, 26, 42]):
        b += '<rect x="%s" y="%s" width="14" height="%s" rx="3" fill="%s"/>' % (68 + i * 24, 114 - h, h, [R, G, R, G][i])
    return _frame(b, 'Drawing of a roadmap with four steps: review, plan, build and grow')

def implement():
    b = ''
    nodes = [(110, 120, 'laptop'), (110, 270, 'phone'), (450, 120, 'cloud'), (450, 270, 'till')]
    for x, y, k in nodes:
        b += '<line x1="%s" y1="%s" x2="280" y2="195" stroke="%s" stroke-width="2.5" stroke-dasharray="4 7"/>' % (x, y, MU)
    b += '<circle cx="280" cy="195" r="58" fill="%s" opacity=".12"/><circle cx="280" cy="195" r="40" fill="url(#gR)"/><path d="M262 195 l12 12 l24 -26" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' % R
    def box(x, y, c):
        return '<rect x="%s" y="%s" width="84" height="64" rx="14" fill="%s" stroke="%s"/>' % (x - 42, y - 32, P2, LN) + '<circle cx="%s" cy="%s" r="9" fill="%s"/>' % (x, y - 8, c) + _bar(x - 24, y + 10, 48, MU, 6, 3, .7)
    b += box(110, 120, G) + box(110, 270, R) + box(450, 120, R) + box(450, 270, G)
    return _frame(b, 'Drawing of a laptop, phone, till and online space all connected to one set up')

def licence():
    b = '<rect x="90" y="70" width="230" height="260" rx="16" fill="%s" stroke="%s"/>' % (P2, LN)
    b += _bar(116, 100, 120, '#fff', 12, 5, .9) + _bar(116, 126, 80, G, 8, 4)
    for i in range(7):
        b += _bar(116, 160 + i * 18, 170 if i % 3 else 140, MU, 6, 3, .5)
    b += '<line x1="116" y1="292" x2="230" y2="292" stroke="%s" stroke-width="2"/>' % MU
    b += '<g transform="translate(360 150)"><path d="M70 0 L140 24 V86 C140 130 100 160 70 176 C40 160 0 130 0 86 V24 Z" fill="url(#gG)"/><path d="M70 14 L128 34 V86 C128 122 96 148 70 162 C44 148 12 122 12 86 V34 Z" fill="none" stroke="#fff" stroke-opacity=".5"/><path d="M42 88 l20 20 l40 -44" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>'
    b += '<g transform="translate(330 70)"><circle cx="20" cy="20" r="14" fill="none" stroke="%s" stroke-width="6"/><line x1="32" y1="30" x2="90" y2="70" stroke="%s" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="58" x2="72" y2="76" stroke="%s" stroke-width="6" stroke-linecap="round"/><line x1="58" y1="48" x2="58" y2="64" stroke="%s" stroke-width="6" stroke-linecap="round"/></g>' % (R, R, R, R)
    return _frame(b, 'Drawing of a licence document next to a shield with a tick and a key')

def training():
    b = '<rect x="70" y="60" width="420" height="170" rx="14" fill="%s" stroke="%s"/>' % (BG, LN)
    b += _bar(96, 86, 150, '#fff', 12, 5, .9) + _bar(96, 112, 110, G, 8, 4)
    for i in range(4):
        b += _bar(96, 140 + i * 16, 190 - i * 18, MU, 6, 3, .5)
    b += '<rect x="330" y="86" width="136" height="110" rx="10" fill="%s" stroke="%s"/><path d="M342 180 L376 140 L404 162 L432 116 L454 150 V184 H342Z" fill="%s" opacity=".9"/><circle cx="440" cy="106" r="6" fill="#fff" opacity=".8"/>' % (P2, LN, R)
    for i, x in enumerate([120, 200, 280, 360, 440]):
        c = [R, G][i % 2]
        b += '<circle cx="%s" cy="276" r="18" fill="%s" opacity=".9"/><path d="M%s 330 a28 24 0 0 1 56 0 Z" fill="%s" opacity=".75"/>' % (x, c, x - 28, c)
    return _frame(b, 'Drawing of a training session with a board and five people')

def support():
    b = '<g transform="translate(70 70)"><rect width="240" height="94" rx="18" fill="%s" stroke="%s"/><path d="M40 94 v30 l32 -30" fill="%s" stroke="%s"/>' % (P2, LN, P2, LN)
    b += _bar(26, 26, 150, '#fff', 8, 4, .85) + _bar(26, 46, 190, MU, 7, 3.5, .55) + _bar(26, 62, 120, MU, 7, 3.5, .55) + '</g>'
    b += '<g transform="translate(250 190)"><rect width="230" height="84" rx="18" fill="url(#gG)"/><path d="M190 84 v26 l-30 -26" fill="%s"/>' % '#0e8a40'
    b += _bar(24, 24, 140, '#fff', 8, 4, .95) + _bar(24, 44, 170, '#fff', 7, 3.5, .7) + '</g>'
    b += '<g transform="translate(70 296)">' + ''.join('<circle cx="%s" cy="14" r="12" fill="%s"/><path d="M%s 14 l4 4 l8 -9" stroke="#0b0b0e" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' % (14 + i * 36, G, 8 + i * 36) for i in range(3)) + _bar(130, 8, 120, MU, 8, 4, .6) + '</g>'
    b += '<g transform="translate(420 70)"><path d="M10 52 a40 40 0 0 1 80 0" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/><rect x="2" y="48" width="16" height="30" rx="8" fill="%s"/><rect x="82" y="48" width="16" height="30" rx="8" fill="%s"/><path d="M90 76 q0 22 -34 24" fill="none" stroke="%s" stroke-width="5" stroke-linecap="round"/></g>' % (MU, R, R, MU)
    return _frame(b, 'Drawing of a help conversation with answers and ticks')

def brand():
    b = '<g transform="translate(70 70)"><rect width="190" height="240" rx="18" fill="%s" stroke="%s"/><circle cx="95" cy="86" r="44" fill="url(#gR)"/><path d="M70 84 q25 -40 52 -6 q-10 30 -30 40 q-22 -8 -22 -34z" fill="%s" opacity=".95"/>' % (P2, LN, G)
    b += _bar(40, 156, 110, '#fff', 12, 5, .92) + _bar(54, 178, 82, MU, 7, 3.5, .7) + _bar(60, 198, 70, G, 7, 3.5) + '</g>'
    for i, c in enumerate([R, '#ff6a72', G, '#3be883', '#ffffff', LN]):
        b += '<rect x="%s" y="%s" width="54" height="54" rx="14" fill="%s" stroke="%s"/>' % (300 + (i % 3) * 66, 80 + (i // 3) * 66, c, LN)
    b += '<g transform="translate(300 226)"><rect width="198" height="84" rx="14" fill="%s" stroke="%s"/>' % (P2, LN) + _bar(18, 20, 90, '#fff', 14, 5, .92) + _bar(18, 44, 140, MU, 7, 3.5, .6) + _bar(18, 58, 110, MU, 7, 3.5, .6) + '</g>'
    return _frame(b, 'Drawing of a logo card, a colour palette and a type sample')

VIS = dict(website=website, apps=apps, software=software, consult=consult, implement=implement, licence=licence, training=training, support=support, brand=brand)
