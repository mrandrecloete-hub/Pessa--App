"""Sample websites shown on the Services page. The businesses are invented. Written into mula/demos/ by build.py."""
import os
WA = 'https://wa.me/264836768512?text=I%20would%20like%20a%20website%20like%20your%20sample'

def sun_scene():
    return '''<svg class="scene" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b3d"/><stop offset=".55" stop-color="#c4553b"/><stop offset="1" stop-color="#f4b860"/></linearGradient></defs><rect width="1200" height="600" fill="url(#sky)"/><circle cx="850" cy="330" r="92" fill="#ffe3a1"/><path d="M0 420L180 330 320 400 520 300 760 440 960 350 1200 430V600H0Z" fill="#8a3b2e"/><path d="M0 500C220 400 380 470 560 490S940 420 1200 500V600H0Z" fill="#5b241f"/><path d="M0 560C300 500 600 590 1200 530V600H0Z" fill="#2a1110"/><g fill="#1c0b0a"><path d="M205 520l6-110h8l7 110z"/><path d="M140 412q35-46 76-34 45-14 86 33-47-12-83 0-38-12-79 1z"/></g></svg>'''

def plate():
    return '''<svg class="scene art" viewBox="0 0 500 500" aria-hidden="true"><circle cx="250" cy="250" r="230" fill="#f6efe2"/><circle cx="250" cy="250" r="180" fill="#fffaf0" stroke="#e3d6bd" stroke-width="3"/><path d="M150 270c0-80 70-130 140-105s90 110 20 150-160 35-160-45z" fill="#c9622f"/><circle cx="215" cy="235" r="34" fill="#e8a13a"/><circle cx="300" cy="270" r="26" fill="#a8321f"/><g fill="#3f6b3a"><ellipse cx="305" cy="190" rx="42" ry="17" transform="rotate(-30 305 190)"/><ellipse cx="190" cy="310" rx="38" ry="15" transform="rotate(35 190 310)"/></g><circle cx="262" cy="205" r="9" fill="#f6efe2"/><circle cx="252" cy="305" r="7" fill="#f6efe2"/></svg>'''

def house():
    return '''<svg class="scene art" viewBox="0 0 520 440" aria-hidden="true"><rect x="40" y="190" width="440" height="220" fill="#e9edf2"/><path d="M20 200L190 70l170 130z" fill="#1f2a37"/><rect x="280" y="130" width="220" height="80" fill="#f5a524"/><rect x="90" y="250" width="90" height="80" fill="#7fb2d9"/><rect x="220" y="260" width="80" height="150" fill="#1f2a37"/><rect x="340" y="250" width="100" height="80" fill="#7fb2d9"/><path d="M135 250v80M90 290h90M390 250v80M340 290h100" stroke="#fff" stroke-width="6"/><rect x="10" y="408" width="500" height="14" fill="#1f2a37"/></svg>'''

DEMOS = [
 dict(slug='lodge', name='Camelthorn Rest Lodge', kind='Lodge and guest house', font='Georgia,serif', bg='#fbf5ec', ink='#2a1a14', accent='#a8452a', onacc='#fff', full=True, art=sun_scene(),
      nav=['Rooms', 'Experiences', 'Visit'], head='Wake up to the quiet side of Namibia.', sub='Eight stone rooms, long dinners under the stars and morning walks before the heat.', cta='Plan your stay',
      title='Rooms', cards=[('Garden room', 'A shaded stoep, a deep bed and birdsong.', 'From N$ 950'), ('Family cottage', 'Two bedrooms and a braai place of your own.', 'From N$ 1 650'), ('Star deck suite', 'Sleep inside or roll the bed out under the sky.', 'From N$ 2 100')]),
 dict(slug='restaurant', name='Ember and Salt', kind='Restaurant and grill', font='Georgia,serif', bg='#14100d', ink='#f6efe2', accent='#e8a13a', onacc='#1b1206', full=False, art=plate(),
      nav=['Menu', 'Hours', 'Book'], head='Fire, salt and good company.', sub='A neighbourhood grill where the coals are lit at noon and the table is yours all evening.', cta='Book a table',
      title='From the menu', cards=[('Flame grilled steak', 'With roasted garlic butter and seasonal greens.', 'N$ 185'), ('Coastal line fish', 'Lemon, herbs and charred potatoes.', 'N$ 165'), ('Malva pudding', 'Warm, with vanilla custard.', 'N$ 65')]),
 dict(slug='builder', name='Brightline Builders', kind='Building and maintenance', font='system-ui,sans-serif', bg='#ffffff', ink='#1f2a37', accent='#f5a524', onacc='#1f2a37', full=False, art=house(),
      nav=['Services', 'Process', 'Quote'], head='Built straight. Finished on time.', sub='New rooms, roofing, painting and repairs, with a written quote before any work starts.', cta='Get a quote',
      title='What we do', cards=[('Renovations', 'Kitchens, bathrooms and extra rooms.', 'Free site visit'), ('Roofing', 'Repairs, waterproofing and new roofs.', 'Written quote'), ('Painting', 'Inside and outside, tidied up after.', 'Written quote')]),
]

CSS = '''*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}body{background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,sans-serif}
.note{background:#111;color:#fff;font-size:13px;text-align:center;padding:8px 14px}.note a{color:#fff;font-weight:700}
header{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:22px 6vw}header b{font:700 22px var(--f)}nav a{color:inherit;text-decoration:none;margin-left:22px;font-size:15px}nav a:first-child{margin-left:0}
.hero{position:relative;display:grid;grid-template-columns:1.1fr 1fr;gap:40px;align-items:center;padding:60px 6vw 80px}.hero.full{grid-template-columns:1fr;min-height:600px;color:#fff;overflow:hidden}.full .scene{position:absolute;inset:0;width:100%;height:100%}.full .txt{position:relative;max-width:620px;align-self:start;text-shadow:0 2px 20px rgba(0,0,0,.45)}.art{width:100%;max-width:460px;justify-self:center}
h1{font:700 clamp(36px,5.4vw,68px)/1.08 var(--f);margin-bottom:20px}.hero p{font-size:20px;max-width:44ch;margin-bottom:30px}.btn{display:inline-block;background:var(--acc);color:var(--on);padding:15px 30px;border-radius:999px;font-weight:700;text-decoration:none;text-shadow:none}
.list{padding:80px 6vw}h2{font:700 38px var(--f);margin-bottom:34px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}.card{border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-top:5px solid var(--acc);border-radius:14px;padding:28px}.card h3{font:700 22px var(--f);margin-bottom:8px}.card span{display:block;margin-top:18px;font-weight:700}
.end{text-align:center;padding:70px 6vw;background:color-mix(in srgb,var(--acc) 14%,var(--bg))}.end p{margin-bottom:24px}footer{padding:26px 6vw;font-size:13px;opacity:.75;text-align:center}
@media(max-width:800px){.hero,.grid{grid-template-columns:1fr}.hero.full{min-height:560px}}'''

def build(root):
    out = os.path.join(root, 'demos'); os.makedirs(out, exist_ok=True)
    for d in DEMOS:
        a, b, c = d['nav']
        # a photograph in img/hero-<slug>.webp replaces the drawing
        photo = os.path.exists(os.path.join(root, 'img', 'hero-%s.webp' % d['slug']))
        if photo:
            d = dict(d, full=True, art='<img class="scene" src="../img/hero-%s.webp?v=1" alt="" style="object-fit:cover;object-position:70%% 50%%"><div class="scene" style="background:linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.2) 60%%,rgba(0,0,0,.05))"></div>' % d['slug'])
        cards = ''.join('<article class="card"><h3>%s</h3><p>%s</p><span>%s</span></article>' % x for x in d['cards'])
        h = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>{d['name']} | Sample website by Mula Pride</title>
<style>:root{{--bg:{d['bg']};--ink:{d['ink']};--acc:{d['accent']};--on:{d['onacc']};--f:{d['font']}}}{CSS}</style></head><body>
<div class="note">Sample design by Mula Pride Technologies. {d['name']} is not a real business and the prices are examples. <a href="../services.html#samples">Back to Mula Pride</a></div>
<header><b>{d['name']}</b><nav><a href="#list">{a}</a><a href="#list">{b}</a><a href="#end">{c}</a></nav></header>
<section class="hero{' full' if d['full'] else ''}">{d['art'] if d['full'] else ''}<div class="txt"><h1>{d['head']}</h1><p>{d['sub']}</p><a class="btn" href="#end">{d['cta']}</a></div>{'' if d['full'] else d['art']}</section>
<section class="list" id="list"><h2>{d['title']}</h2><div class="grid">{cards}</div></section>
<section class="end" id="end"><h2>Would you like a website like this?</h2><p>We design it around your business, your colours and your words.</p><a class="btn" href="{WA}" target="_blank" rel="noopener">Ask us on WhatsApp</a></section>
<footer>Sample website. Mula Pride Technologies CC, Windhoek.</footer></body></html>'''
        open(os.path.join(out, d['slug'] + '.html'), 'w', encoding='utf-8').write(h)

def showcase():
    items = ''.join('<a class="demo rv" href="demos/%s.html"><span class="shot"><img src="img/demo-%s.webp" alt="Sample website for %s" width="640" height="430" loading="lazy"></span><b>%s</b><small>%s. Sample design. View it</small></a>' % (d['slug'], d['slug'], d['name'], d['name'], d['kind']) for d in DEMOS)
    return '<section id="samples"><div class="wrap"><div class="head center"><span class="eyebrow rv">On display</span><h2 class="h2 rv d1">See what your website could look like.</h2><p class="lead rv d2">Three sample sites we designed to show our work. Open one on your phone. The businesses are invented.</p></div><div class="demos">' + items + '</div></div></section>'
