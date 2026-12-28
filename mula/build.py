#!/usr/bin/env python3
"""Builds the Mula Pride Technologies CC website (static pages) into this folder. Run: python3 mula/build.py
Edit the words here, not in the generated .html files. Contact details are in the CONFIG block."""
import os, html, datetime, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from visuals import VIS
import demos
ROOT = os.path.dirname(os.path.abspath(__file__))
CONFIG = dict(
    company='Mula Pride Technologies CC',
    email='mulapride@pesanamibia.com',                       # also set in js/main.js
    address='Unit 30, La Rene Complex, Kleine Kuppe, Windhoek, Namibia',
    base='https://pesanamibia.com/mula/',
    retail='https://app.pesanamibia.com/', hosp='https://app.pesanamibia.com/royalstay/', pesa_site='https://pesanamibia.com/site/',
    whatsapp='264836768512', whatsapp_show='+264 83 676 8512',
    regno='CC/2026/14761',                             # as shown on the BIPA business name search
    status='Registered with BIPA as a Close Corporation. Registration number CC/2026/14761, registered on 7 December 2026.',
)
C = CONFIG
I = {
 'code': '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
 'compass': '<circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
 'cpu': '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
 'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
 'users': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
 'life': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M4.93 4.93l4.24 4.24M14.83 14.83l4.24 4.24M14.83 9.17l4.24-4.24M4.93 19.07l4.24-4.24"/>',
 'pin': '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
 'mail': '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>',
 'store': '<path d="M3 9l1-5h16l1 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
 'bed': '<path d="M2 18v-8M2 14h20v4M22 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
 'plus': '<path d="M12 5v14M5 12h14"/>',
 'off': '<path d="M1 1l22 22"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.58 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
 'lock': '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
 'flag': '<path d="M4 22V4a1 1 0 0 1 1-1h13l-2 5 2 5H5"/>',
 'chat': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
 'layers': '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
 'file': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6M9 17h6"/>',
 'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
 'globe': '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
 'phone': '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
 'brush': '<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-5 2-5 5 0 2-1 3-2 4 4 1 9 0 9-5"/>',
}
def ic(name, cls=''):
    return '<span class="ico %s"><svg viewBox="0 0 24 24" aria-hidden="true">%s</svg></span>' % (cls, I[name])
def sv(name):
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">%s</svg>' % I[name]

NAV = [('index.html', 'Home'), ('about.html', 'About'), ('services.html', 'Services'), ('products.html', 'Products'), ('documents.html', 'Documents'), ('contact.html', 'Contact')]
import re
IMGV = '20261228b'  # change when pictures change so phones fetch them again
def _v(h):
    return re.sub(r'(img/[\w.-]+\.(?:webp|png|jpg|svg))(?!\?)(?=["\s,])', r'\1?v=' + IMGV, h)

def page(fname, title, desc, body, extra_head='', og=None):
    nav = ''.join('<a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if h == fname else '', t) for h, t in NAV)
    url = C['base'] + ('' if fname == 'index.html' else fname)
    ld = ('{"@context":"https://schema.org","@type":"Organization","name":"%s","url":"%s","logo":"%simg/icon-512.png","description":"%s","address":{"@type":"PostalAddress","streetAddress":"Unit 30, La Rene Complex, Kleine Kuppe","addressLocality":"Windhoek","addressCountry":"NA"},"email":"%s"}'
          % (C['company'], C['base'], C['base'], html.escape(desc, True), C['email']))
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc, True)}"><meta name="theme-color" content="#050506"><meta name="color-scheme" content="dark">
<link rel="canonical" href="{url}"><link rel="icon" href="img/icon-32.png" sizes="32x32"><link rel="icon" href="img/icon-512.png" sizes="512x512"><link rel="apple-touch-icon" href="img/icon-180.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="{C['company']}"><meta property="og:title" content="{html.escape(title, True)}"><meta property="og:description" content="{html.escape(desc, True)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{C['base']}img/og.jpg">
<meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="css/style.css?v={IMGV}"><link rel="preload" href="img/logo-full-sm.webp" as="image">{extra_head}
<script type="application/ld+json">{ld}</script></head>
<body><a class="skip" href="#main">Skip to the content</a>
<header class="hdr"><div class="wrap"><a class="brand" href="index.html" aria-label="{C['company']}, home"><img src="img/emblem.webp" alt="" width="65" height="40"><span><b><i>MULA</i> <u>PRIDE</u></b><small>TECHNOLOGIES CC</small></span></a>
<nav class="nav" id="nav" aria-label="Main">{nav}</nav><a class="btn sm" href="contact.html">Talk to us</a><button class="burger" aria-label="Open the menu" aria-expanded="false" aria-controls="nav"><span></span></button></div></header>
<main id="main">{body}</main>
<a class="wa" href="https://wa.me/{C['whatsapp']}" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.6-4.8A9 9 0 1 1 8 19.5z"/><path d="M8.8 8.2c.3-.6 1-.5 1.3.1l.7 1.6-.7.9c.7 1.5 1.8 2.6 3.2 3.2l.8-.8 1.7.8c.5.3.3 1.4-.6 1.8-2.6 1-7.4-3.700-6.4-7.600z"/></svg><span>WhatsApp</span></a>
<footer><div class="wrap"><div class="fgrid">
<div><a class="brand" href="index.html"><img src="img/emblem.webp" alt="" width="65" height="40"><span><b><i>MULA</i> <u>PRIDE</u></b><small>TECHNOLOGIES CC</small></span></a><p style="margin-top:18px;max-width:34ch">The home of the Pesa family of products, and of the companies and ideas still to come. Proudly Namibian.</p></div>
<div><h4>Company</h4><ul><li><a href="about.html">About us</a></li><li><a href="services.html">Services</a></li><li><a href="products.html">Products</a></li><li><a href="documents.html">Documents</a></li><li><a href="contact.html">Contact</a></li></ul></div>
<div><h4>Products</h4><ul><li><a href="{C['retail']}">Pesa Retail Namibia</a></li><li><a href="{C['hosp']}">RoyalStay Hospitality</a></li><li><a href="{C['pesa_site']}">Pesa website</a></li><li><a href="https://mrandrecloete-hub.github.io/royalstay-website/">RoyalStay website</a></li></ul><h4 style="margin-top:22px">Legal</h4><ul><li><a href="privacy.html">Privacy</a></li><li><a href="terms.html">Terms of use</a></li></ul></div>
<div><h4>Visit and write</h4><p>{C['address']}</p><p><a href="mailto:{C['email']}" style="color:var(--green2)">{C['email']}</a></p></div></div>
<div class="fbot"><span>&copy; <span id="yr">{datetime.date.today().year}</span> {C['company']}. All rights reserved.</span><span>{html.escape(C['status'])}</span></div></div></footer>
<script src="js/main.js?v={IMGV}" defer></script></body></html>'''

def cta_band(title='Have an idea, a problem or a business to grow?', text='Tell us what you need. We reply in plain language, with a clear next step and no jargon.', btn='Start the conversation'):
    return f'<section><div class="wrap"><div class="band rv"><h2>{title}</h2><p>{text}</p><a class="btn" href="contact.html">{btn} {sv("arrow")}</a></div></div></section>'

# ---------------------------------------------------------------- home
CIRCUIT = '''<svg class="circuit" viewBox="0 0 1200 520" preserveAspectRatio="none" aria-hidden="true"><path class="r" d="M0 120H200L240 160H420L460 120H640"/><path class="g" d="M0 210H140L180 250H380L420 290H600"/><path class="r" d="M0 330H260L300 290H520"/><path class="g" d="M0 420H180L220 380H460L500 420H680"/><path class="r" d="M1200 90H980L940 130H800"/><path class="g" d="M1200 440H1040L1000 400H860"/></svg>'''
services = [
 ('globe', 'Website design and development', 'Business websites, landing pages and online price lists that look sharp, load fast and work well on a phone.', ['Company and brand websites', 'Online price lists and shop pages', 'Contact forms and search friendly pages']),
 ('phone', 'App development', 'Installable apps for phone, tablet and till, built on the same engine as the Pesa family and ready for bad connections.', ['Web apps you install like any app', 'Offline first, in several languages', 'Phone, tablet and POS terminal screens']),
 ('code', 'Software design and engineering', 'We turn how your business really works into clear screens, sound data and reports you can trust.', ['Process mapping and screen design', 'Dashboards, reports and data models', 'Connections to email, WhatsApp and accounting']),
 ('compass', 'Business and technology consultancy', 'We look at how your business runs today, find where time and money leak, and plan the practical steps to fix it.', ['Process and systems review', 'Digital roadmaps', 'Project management']),
 ('cpu', 'IT consulting and implementation', 'Choosing, setting up and connecting the right tools, then moving your data across safely.', ['Set up and data import', 'Accounting and reporting links', 'Backups and recovery planning']),
 ('shield', 'Licensing and intellectual property', 'We own, manage and license software and brands, so good ideas can reach many businesses without being copied.', ['Software licences for partners', 'Trademark and brand management', 'White label talks']),
 ('brush', 'Brand and digital identity', 'A look and a voice your customers recognise, from the logo to the social media picture.', ['Logo and colour guidance', 'Social media and print pictures', 'Brand guide for your team']),
 ('users', 'Training and staff development', 'Hands on training so your team uses their tools with confidence. We keep records of who was trained, not certificates.', ['On site and online sessions', 'Written guides in plain language', 'Training records for your files']),
 ('life', 'Support and care', 'Help when you need it, updates that do not break your day, and honest advice when something should not be done.', ['Help desk', 'Updates and fixes', 'Check ups for your systems']),
]
# the detailed service pages: (anchor, number, eyebrow, title, intro, what you get, good for, picture)
svc_more = [
 ('websites', 'Website design', 'Websites that make a business look as good as it is.', 'A website is the shop window people check before they ever walk in or call. We design it around your customers, write it in plain language and build it to open quickly on a cheap phone with a weak signal.',
  ['Company and brand websites with your logo, colours and story', 'Landing pages for a product, a launch or a special offer', 'Online price lists and shop pages that send orders straight to your phone or email', 'Clean, modern layouts that work on phone, tablet and desktop', 'Contact and booking forms, maps and links to WhatsApp', 'Search friendly pages, social sharing pictures and fast loading', 'Pages in English, Afrikaans and German where you need them', 'Help choosing and connecting your address (domain) and hosting'],
  'Shops, lodges, restaurants, consultants, clinics, schools, builders and anyone who wants a serious online home.', 'website'),
 ('apps', 'App development', 'Apps your team installs in seconds and uses all day.', 'We build web apps that install from the browser like any app, keep working when the connection drops and keep your records on your own devices. It is the same approach behind Pesa Retail and RoyalStay Hospitality, which you can open today.',
  ['Installable apps for Android, iPhone, tablet and computer from one build', 'Offline first, so a bad signal never stops a sale, a booking or a count', 'Till and POS terminal screens, including a second screen for the customer', 'Sign in with roles, so staff only see what they should', 'Reports, receipts, invoices and PDF or WhatsApp sharing', 'Your own look: logo, colours and language', 'Updates that arrive by themselves, without breaking the day', 'Sample screens you can try before you commit'],
  'Businesses with a daily routine that a paper book or a spreadsheet no longer handles: selling, booking, stock, jobs, members or deliveries.', 'apps'),
 ('software', 'Software design', 'Clear design first, so the software fits the business.', 'Good software starts on paper. We map how work really flows, design the screens people will touch all day and plan the data and reports behind them, so what we build is simple to use and simple to keep.',
  ['Process mapping: who does what, in which order, and where time is lost', 'Screen and flow design with clickable samples, before any building starts', 'Data design: what is stored, how it is named and how it is kept tidy', 'Dashboards and reports for owners, managers and accountants', 'Roles, approvals and a record of who changed what', 'Connections to email, WhatsApp and accounting tools', 'Test plans and a simple handover guide', 'Honest advice on what to build, what to buy and what to leave alone'],
  'Owners with a big idea, a messy process or an old system that has to be replaced without stopping the business.', 'software'),
 ('consultancy', 'Consultancy', 'Plain advice, practical steps.', 'We sit with you, look at how the business runs today and write down a short plan you can actually follow.',
  ['Review of your processes, tools and costs', 'A digital roadmap in plain language with steps and rough costs', 'Choosing between building, buying and combining', 'Project management while the plan is carried out'], 'Owners deciding where to spend the next amount on technology.', 'consult'),
 ('implementation', 'IT implementation', 'From a good tool to a working business.', 'The best tool does nothing until it is set up properly. We install, connect and move your data across, then check that everything adds up.',
  ['Set up of shops, tills, devices and users', 'Import of stock, customers and balances from spreadsheets', 'Links to accounting, reporting and messaging', 'Backups and a written recovery plan'], 'Businesses switching from books, spreadsheets or an older system.', 'implement'),
 ('licensing', 'Licensing and intellectual property', 'Good ideas, protected and shared.', 'We own the Pesa products and the know how behind them. Partners can use them under a licence, with clear terms on what is allowed.',
  ['Software licences for partners and resellers', 'Brand and trademark management', 'White label discussions for suitable partners', 'Terms and records kept in order, with legal details to be confirmed with the relevant legal bodies, authorities and entities of Namibia'], 'Partners who want to offer Pesa under their own relationship, and creators with a product idea.', 'licence'),
 ('brand', 'Brand and digital identity', 'A look people remember.', 'A strong brand makes a small business feel big. We help you settle on colours, a logo direction and a voice, then apply it everywhere.',
  ['Logo and colour direction for your business', 'Social media and print pictures', 'A one page brand guide your whole team can follow', 'Matching app and website look'], 'New businesses and owners who want to look as professional as they are.', 'brand'),
 ('training', 'Training', 'Confidence for your whole team.', 'People use tools well when they feel sure of them. We train in small groups, in plain language, and give you written guides to keep.',
  ['On site and online sessions', 'Role based guides for owners, cashiers, managers and front desk', 'Practice with sample data, so mistakes cost nothing', 'Training records for your files (records, not certificates)'], 'Teams starting with a new system or welcoming new staff.', 'training'),
 ('support', 'Support and care', 'Someone to call when it matters.', 'Even good software needs care. We answer questions, fix problems and keep your tools current.',
  ['Help desk by message and email', 'Updates and fixes that do not break your day', 'Regular check ups of your systems and backups', 'Honest advice when something should not be done'], 'Every customer, from day one.', 'support'),
]
def svc_cards(detail=False, limit=None):
    out = ''
    for i, (ico, t, d, ls) in enumerate(services[:limit]):
        out += '<article class="card %s rv d%d">%s<h3>%s</h3><p>%s</p>%s</article>' % ('g' if i % 2 else '', i % 3, ic(ico), t, d, ('<ul>' + ''.join('<li>%s</li>' % x for x in ls) + '</ul>') if detail else '')
    return out
faq_section = f'''<section><div class="wrap"><div class="head center"><span class="eyebrow rv">Questions</span><h2 class="h2 rv d1">Straight answers.</h2></div><div class="faq">
<details class="rv"><summary>Is Mula Pride Technologies CC registered?</summary><p>{html.escape(C['status'])} You can check it yourself on the public company search of the Business and Intellectual Property Authority (BIPA) by searching for the business name. Tax and other registrations are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.</p></details>
<details class="rv"><summary>What does Mula mean?</summary><p>Mula is Namibian slang for money. Mula Pride is the pride of looking after your money well and building something you are proud of.</p></details>
<details class="rv"><summary>Do your apps need the internet?</summary><p>They work offline for selling, booking, stock and reports. They need the internet the first time you open them, to turn on syncing, and to send things such as email or WhatsApp messages.</p></details>
<details class="rv"><summary>Where is my business data kept?</summary><p>On your own devices first. If you choose to turn on syncing, it goes to your own online space that you set up. We do not run a central server that holds your records.</p></details>
<details class="rv"><summary>Can you build something just for my business?</summary><p>Yes. We build custom apps and systems, and we also license our own products. Tell us the problem and we will tell you honestly which one fits.</p></details>
<details class="rv"><summary>Do you give legal, tax or accounting advice?</summary><p>No. Our tools help you keep records and produce figures for your accountant. Tax, privacy and legal matters are to be confirmed with the relevant legal bodies, authorities and entities of Namibia and with your own advisers.</p></details></div></div></section>'''
founder = """<section id="founder"><div class="wrap split"><div class="founder-pic rv"><img src="img/founder.webp" alt="Bjorn Van Rensburg, Founder and CEO of Mula Pride Technologies CC" width="800" height="1000" loading="lazy"></div>
<div><span class="eyebrow rv">Meet the founder</span><p class="founder-role rv d1">Founder and CEO</p>
<p class="lead rv d2">I started Mula Pride Technologies with one belief: a Namibian business deserves tools built for the way it really works.</p>
<p class="rv d2" style="color:var(--muted)">Our owners do not wait for perfect conditions. They open the doors, count the cash, carry the credit and keep going when the connection drops. They should not have to run all of that from a notebook, or from software designed for somewhere else.</p>
<p class="rv d2" style="color:var(--muted)">So we build here, for here. Pesa Retail Namibia and RoyalStay Hospitality are the beginning, not the finish line. My promise is simple: plain language, honest answers and products that earn their place in your business every day.</p>
<p class="rv d2" style="color:var(--muted)">Your mula is your hard work. Your pride is what you build with it. We are here to help you protect both.</p>
<a class="btn rv d3" href="contact.html">Talk to us</a></div></div></section>"""
home = f'''
<section class="hero"><div class="grid"></div>{CIRCUIT}<div class="wrap cols">
<div><span class="eyebrow rv">Windhoek, Namibia</span><h1 class="rv d1">Technology with <span class="grad">Namibian pride.</span></h1>
<p class="lead rv d2">{C['company']} builds software, advises businesses and owns the products that help Namibian businesses run, grow and last.</p>
<div class="cta rv d2"><a class="btn" href="products.html">Explore our products {sv('arrow')}</a><a class="btn ghost" href="contact.html">Talk to us</a></div>
<div class="chips rv d3"><span class="chip"><i></i>Software</span><span class="chip r"><i></i>Consultancy</span><span class="chip"><i></i>Intellectual property</span><span class="chip r"><i></i>Training</span></div></div>
<div class="art rv d1"><img src="img/logo-full-sm.webp" srcset="img/logo-full-sm.webp 768w, img/logo-full.webp 1333w" sizes="(max-width:980px) 90vw, 560px" alt="Mula Pride Technologies CC logo: a red and silver eagle head with circuit lines" width="768" height="474"></div></div></section>
<div class="strip" aria-hidden="true"><div class="row">{''.join('<span>%s</span>' % w for w in ['Software','Consultancy','Intellectual property','Training','Support','Made in Namibia','Software','Consultancy','Intellectual property','Training','Support','Made in Namibia'])}</div></div>
<section><div class="wrap split"><div><span class="eyebrow rv">Who we are</span><h2 class="h2 rv d1">The mother company of a growing family.</h2>
<p class="lead rv d2">Mula Pride Technologies CC is where ideas become products. We build and look after Pesa Retail Namibia and RoyalStay Hospitality, and we are the home for the companies and products that come next.</p>
<p class="rv d2" style="color:var(--muted)">Mula is Namibian slang for money. Pride is what we want every owner to feel about the business they built. That is the whole idea: tools that help real people look after their money and be proud of their work.</p>
<a class="btn ghost rv d3" href="about.html">Read our story {sv('arrow')}</a></div>
<div class="panel rv d1"><div class="facts"><div class="fact"><b class="r"><span data-count="2">2</span></b><span>products live today</span></div><div class="fact"><b class="gr"><span data-count="3">3</span></b><span>languages: English, Afrikaans and German</span></div><div class="fact"><b class="gr">Offline</b><span>ready, so a bad connection does not stop the day</span></div><div class="fact"><b class="r">Own</b><span>your records stay on your own devices</span></div></div></div></div></section>
{founder}
<section id="technology"><div class="wrap"><div class="head center"><span class="eyebrow rv">Technology</span><h2 class="h2 rv d1">Modern technology, built for Namibian business.</h2><p class="lead rv d2">The technology behind our work is chosen for one reason: it must keep a real business running, on a real phone, on a real connection.</p></div><div class="cards"><article class="card rv"><h3>Apps that install and work offline</h3><p>Progressive web apps that install on phone, tablet and desktop, and keep working when the connection drops.</p></article><article class="card rv"><h3>Websites and online shops</h3><p>Fast, mobile first sites, price lists and order pages that send requests straight to your phone or email.</p></article><article class="card rv"><h3>Data you own</h3><p>Clear records, backups and exports, so your business information stays yours and can be checked.</p></article><article class="card rv"><h3>Payments and reports</h3><p>Cash, card and wallet records, VAT figures and accountant pages that add up and can be traced.</p></article><article class="card rv"><h3>Languages and local needs</h3><p>English, Afrikaans and German in our apps, and wording and rules made for Namibia.</p></article><article class="card rv"><h3>Systems that connect</h3><p>Phones, tills, printers and the web working together, set up properly and supported after.</p></article></div><p class="center rv" style="margin-top:34px"><a class="btn ghost" href="services.html">See how we can help</a></p></div></section>
<section style="background:linear-gradient(180deg,transparent,rgba(255,255,255,.02),transparent)"><div class="wrap"><div class="head center"><span class="eyebrow rv">What we do</span><h2 class="h2 rv d1">How we make business easier.</h2><p class="lead rv d2">From one app on one phone to the systems a whole team depends on.</p></div><div class="cards two">{svc_cards(limit=4)}</div><p class="center rv" style="margin-top:34px"><a class="btn ghost" href="services.html">See all nine services {sv('arrow')}</a></p></div></section>
<section><div class="wrap"><div class="head center"><span class="eyebrow rv">Our products</span><h2 class="h2 rv d1">Products you can use today.</h2><p class="lead rv d2">Two apps, one family. Same engine, the same care, each built for its own kind of business.</p></div>
<div class="prods">
<article class="prod retail rv"><span class="tag">Live now</span><h3>Pesa Retail Namibia</h3><div class="slogan">Your Mula, Your Pride</div><p>The app for shops, spazas and general dealers. Sell, count stock, record credit, make invoices and see the day at a glance.</p><div class="devices"><div class="dev-desk"><img src="img/retail-desktop2.webp" alt="Pesa Retail Namibia on a desktop computer" width="1200" height="750" loading="lazy"></div><div class="dev-row"><div class="dev-tab"><img src="img/retail-tablet2.webp" alt="Pesa Retail Namibia on a tablet" width="600" height="800" loading="lazy"></div><div class="dev-phone"><img src="img/retail-phone2.webp" alt="Pesa Retail Namibia on a phone" width="520" height="1067" loading="lazy"></div></div><p class="dev-note">Desktop, tablet and phone</p></div><ul class="feats"><li>Point of sale with cash, card, wallet and split payments</li><li>Stock, suppliers, customers who owe, and invoices</li><li>VAT figures and accountant pages</li><li>Works offline, in English, Afrikaans and German</li></ul><div class="acts"><a class="btn green" href="{C['retail']}">Open Pesa Retail</a><a class="btn ghost" href="products.html#retail">Learn more</a></div></article>
<article class="prod hosp rv d1"><span class="tag">Live now</span><h3>RoyalStay Hospitality</h3><div class="slogan">Run your whole property from one app</div><p>The app for lodges, guest houses, hotels, restaurants and bars. Rooms, bookings, tables and the kitchen, in one place.</p><div class="devices"><div class="dev-desk"><img src="img/royalstay-desktop2.webp" alt="RoyalStay Hospitality on a desktop computer" width="1200" height="750" loading="lazy"></div><div class="dev-row"><div class="dev-tab"><img src="img/royalstay-tablet2.webp" alt="RoyalStay Hospitality on a tablet" width="600" height="800" loading="lazy"></div><div class="dev-phone"><img src="img/royalstay-phone2.webp" alt="RoyalStay Hospitality on a phone" width="520" height="1067" loading="lazy"></div></div><p class="dev-note">Desktop, tablet and phone</p></div><ul class="feats"><li>Room bookings, stays and guest bills</li><li>Tables, tabs and a kitchen and bar board</li><li>Guests, licences and levy reminders</li><li>Stock, invoices, expenses and reports</li></ul><div class="acts"><a class="btn" href="{C['hosp']}">Open RoyalStay Hospitality</a><a class="btn ghost" href="https://mrandrecloete-hub.github.io/royalstay-website/">RoyalStay website</a></div></article>
</div></div></section>
<section style="background:radial-gradient(60% 60% at 50% 40%,rgba(242,34,46,.07),transparent)"><div class="wrap split"><div><span class="eyebrow rv">One family</span><h2 class="h2 rv d1">Built to grow, one product at a time.</h2><p class="lead rv d2">Every new product starts from the same strong base: the way we handle your records, your languages, your offline days and your support. Add a product, keep the same trust.</p><p class="rv d2" style="color:var(--muted)">More products and companies will join the family. If you have a business problem that deserves its own app, we would like to hear it.</p><a class="btn rv d3" href="contact.html">Pitch us an idea {sv('arrow')}</a></div>
<div class="family rv d1" aria-label="The Mula Pride family: Pesa Retail Namibia, RoyalStay Hospitality"><div class="core"><img src="img/emblem.webp" alt=""></div>
<div class="node n1"><div class="dot pic"><img src="img/pesa-icon.webp" alt="" width="192" height="192"></div>Pesa Retail<br>Namibia</div><div class="node n2"><div class="dot pic"><img src="img/royalstay-icon.webp" alt="" width="192" height="192"></div>RoyalStay<br>Hospitality</div></div></div></section>
<section><div class="wrap"><div class="head center"><span class="eyebrow rv">Why Mula Pride</span><h2 class="h2 rv d1">The things we will not compromise on.</h2></div><div class="cards">
<article class="card rv">{ic('flag')}<h3>Built in Namibia</h3><p>We know the VAT questions, the public holidays, the load shedding of the connection and the way a Namibian shop really runs.</p></article>
<article class="card g rv d1">{ic('off')}<h3>Works offline</h3><p>Sell, book and count even when the internet drops. It catches up by itself when the connection returns.</p></article>
<article class="card rv d2">{ic('lock')}<h3>Your records are yours</h3><p>Data is kept on your own devices first. Syncing, when you turn it on, goes to your own space and not to a server we run.</p></article>
<article class="card g rv">{ic('chat')}<h3>Plain language</h3><p>No jargon, no tricks. We tell you what a tool does, what it does not do, and what still needs a professional.</p></article>
<article class="card rv d1">{ic('layers')}<h3>One family, one standard</h3><p>The same care in every product, so learning one makes the next one easy.</p></article>
<article class="card g rv d2">{ic('users')}<h3>People first</h3><p>Training and support are part of the product, not an extra. A tool only works when the team is comfortable with it.</p></article></div></div></section>
{cta_band()}'''

# ---------------------------------------------------------------- about
about = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / About</div><span class="eyebrow">About us</span><h1>Proudly Namibian technology.</h1><p class="lead">We build the tools we wished Namibian business owners already had.</p></div></section>
<section><div class="wrap split"><div class="prose"><h2 style="margin-top:0">Our story</h2><p>Running a business in Namibia means juggling cash, credit, stock, staff, bookings and the paperwork that goes with them, often on a phone and often with a weak connection. Too many good businesses keep their records in notebooks, or pay for tools made for other countries.</p><p>So we started building. First came Pesa Retail Namibia, for shops. Then RoyalStay Hospitality, for lodges, guest houses, hotels, restaurants and bars. Both are built on the same engine, work offline and speak English, Afrikaans and German.</p><p>Mula Pride Technologies CC is the company behind them, and the mother company for everything that follows.</p></div>
<div class="panel"><div class="timeline"><div class="tl"><b>2026</b><span>Pesa Retail Namibia is built in Windhoek for shops and general dealers.</span></div><div class="tl"><b>2026</b><span>RoyalStay Hospitality joins the family for lodges, guest houses, hotels, restaurants and bars.</span></div><div class="tl"><b>2026</b><span>The name Mula Pride Technologies CC is approved for reservation by BIPA.</span></div><div class="tl"><b>Next</b><span>Register the corporation, register the Pesa brand and grow the family.</span></div></div></div></div></section>
{founder}
<section style="background:linear-gradient(180deg,transparent,rgba(255,255,255,.02),transparent)"><div class="wrap"><div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:22px"><article class="card rv"><span class="eyebrow">Mission</span><h3 style="font-size:24px">Make good tools simple, local and fair.</h3><p>Give every Namibian business, big or small, tools that are easy to learn, honest about what they do and built for how business really works here.</p></article><article class="card g rv d1"><span class="eyebrow">Vision</span><h3 style="font-size:24px">A family of products Namibians are proud of.</h3><p>A home for companies and products that solve real problems, start in Namibia and are good enough to travel.</p></article></div></div></section>
<section><div class="wrap"><div class="head center"><span class="eyebrow rv">What we believe</span><h2 class="h2 rv d1">Our values.</h2></div><div class="values">
<article class="card rv">{ic('flag')}<h3>Pride</h3><p>In our work, our country and the people who use what we make.</p></article><article class="card g rv d1">{ic('lock')}<h3>Honesty</h3><p>We say what a tool can do and what it cannot. We never claim approvals we do not have.</p></article><article class="card rv d2">{ic('users')}<h3>Respect</h3><p>For your time, your data and your questions, however small.</p></article><article class="card g rv d3">{ic('layers')}<h3>Craft</h3><p>Simple on the surface, careful underneath, and tested before it reaches you.</p></article></div></div></section>
{cta_band('Want to build something with us?', 'Whether you need a system for your business or have an idea for the next product in the family, we would like to talk.', 'Contact us')}'''

# ---------------------------------------------------------------- services

def svc_art(key, vis):
    # a picture in img/svc-<key>.webp replaces the drawing for that service
    if not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'img', 'svc-%s.webp' % key)):
        return VIS[vis]()
    alt = {'websites': 'Illustration of a lodge website on a laptop and the same site on a phone', 'apps': 'Illustration of a shop sales app on two phones beside a receipt printer', 'software': 'Illustration of a business dashboard, a screen of code and a notepad of screen sketches', 'consultancy': 'Illustration of a consultant and a business owner looking at a roadmap: review, plan, build, grow', 'implementation': 'Illustration of a laptop, phone, till, printer and card machine on a shop counter connected to the cloud', 'licensing': 'Illustration of a software licence, a shield with a tick, a key and books on intellectual property', 'brand': 'Illustration of a logo design on screen with business cards, a type sample and colour swatches', 'training': 'Illustration of a trainer teaching a small team with laptops', 'support': 'Illustration of a support person with a headset helping a customer, with a help chat on screen'}.get(key, '')
    return '<img class="vis" src="img/svc-%s.webp" alt="%s" width="1200" height="800" loading="lazy">' % (key, alt)

def svc_block(i, row):
    key, eb, title, intro, items, good, vis = row
    big = i < 3
    li = ''.join('<li>%s</li>' % x for x in items)
    return ('<section id="%s" class="svc%s"><div class="wrap svc-grid %s"><div class="svc-text"><span class="eyebrow rv">%s</span><h2 class="h2 rv d1">%s</h2><p class="lead rv d2">%s</p>'
            '<ul class="tick rv d2">%s</ul><p class="good rv d3"><b>Good for:</b> %s</p><a class="btn %s rv d3" href="contact.html">Talk to us about this %s</a></div>'
            '<div class="svc-art rv d1"><div class="frame">%s</div></div></div></section>') % (key, ' big' if big else '', 'flip' if i % 2 else '', eb, title, intro, li, good, '' if big else 'ghost', sv('arrow'), svc_art(key, vis))
svc_chips = '<section class="chipnav"><div class="wrap"><div class="jump rv">' + ''.join('<a href="#%s">%s</a>' % (r[0], r[1]) for r in svc_more) + '</div></div></section>'
svc_sections = ''.join(svc_block(i, r) for i, r in enumerate(svc_more))
engage = [('Project', 'A clear scope, a fixed price and a delivery date, for a defined piece of work.'), ('Retainer', 'A monthly arrangement for support, updates and advice when you need us regularly.'), ('Licence', 'Use our ready made products under a licence, with setup and training included.')]
services_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Services</div><span class="eyebrow">Services</span><h1>What we can do for you.</h1><p class="lead">Practical help with software, systems and the people who use them.</p></div></section>
{svc_chips}
{demos.showcase()}
{svc_sections}
<section style="background:linear-gradient(180deg,transparent,rgba(255,255,255,.02),transparent)"><div class="wrap"><div class="head center"><span class="eyebrow rv">Ways to work with us</span><h2 class="h2 rv d1">Pick what suits your business.</h2></div><div class="cards">{''.join('<article class="card %s rv d%d">%s<h3>%s</h3><p>%s</p></article>' % ('g' if i == 1 else '', i, ic(['layers','life','shield'][i], 'g' if i == 1 else ''), t, d) for i, (t, d) in enumerate(engage))}</div></div></section>
<section><div class="wrap"><div class="head center"><span class="eyebrow rv">How we work</span><h2 class="h2 rv d1">Five steps, no surprises.</h2></div><div class="steps">
<div class="step rv"><h3>Discover</h3><p>We listen and look at how the business really runs.</p></div><div class="step rv d1"><h3>Design</h3><p>A clear plan, a fixed scope and a simple price.</p></div><div class="step rv d2"><h3>Build</h3><p>Short rounds, so you see progress and can steer it.</p></div><div class="step rv d3"><h3>Launch</h3><p>Setup, data moved across and your team trained.</p></div><div class="step rv d3"><h3>Support</h3><p>Updates, help and honest advice as you grow.</p></div></div></div></section>
{cta_band('Tell us what you need.', 'We will come back with a clear next step and an honest view of what it takes.', 'Request a conversation')}'''

# ---------------------------------------------------------------- products
products_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Products</div><span class="eyebrow">Products</span><h1>Our products.</h1><p class="lead">Apps for Namibian business, built on one strong base. Open them in your browser and install them like any app.</p></div></section>
<section id="retail"><div class="wrap"><div class="prods" style="grid-template-columns:1fr">
<article class="prod retail rv" style="display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center"><div><span class="tag">Live now</span><h3>Pesa Retail Namibia</h3><div class="slogan">Your Mula, Your Pride</div><p>For shops, spazas, wholesalers and general dealers. A complete till and back office that fits in a pocket.</p><ul class="feats"><li>Fast point of sale with cash, card, mobile wallet, credit and split payments</li><li>Stock, barcodes, suppliers and purchase orders</li><li>Customers who owe, credit limits and reminders</li><li>Invoices, quotes, VAT figures and accountant pages</li><li>Finance department with budgets and cash flow, and an HR department with leave and attendance</li><li>Offline ready, in English, Afrikaans and German</li></ul><div class="acts"><a class="btn green" href="{C['retail']}">Open Pesa Retail</a><a class="btn ghost" href="{C['pesa_site']}">Pesa website</a></div></div>
<div class="devices"><div class="dev-desk"><img src="img/retail-desktop2.webp" alt="Pesa Retail Namibia on a desktop computer" width="1200" height="750" loading="lazy"></div><div class="dev-row"><div class="dev-tab"><img src="img/retail-tablet2.webp" alt="Pesa Retail Namibia on a tablet" width="600" height="800" loading="lazy"></div><div class="dev-phone"><img src="img/retail-phone2.webp" alt="Pesa Retail Namibia on a phone" width="520" height="1067" loading="lazy"></div></div><p class="dev-note">Desktop, tablet and phone</p></div></article>
<article class="prod hosp rv" id="royalstay" style="display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center"><div><span class="tag">Live now</span><h3>RoyalStay Hospitality</h3><div class="slogan">Run your whole property from one app</div><p>For lodges, guest houses, hotels, restaurants and bars. Everything from the front desk to the kitchen.</p><ul class="feats"><li>Room bookings, stays, check in and out, and guest bills</li><li>Tables and tabs, with a kitchen and bar board</li><li>Guest records and messages</li><li>Licence and levy reminders for the Namibian tourism trade</li><li>Stock, invoices, expenses, money and tax pages and reports</li><li>Team and branches, offline ready, in English, Afrikaans and German</li></ul><div class="acts"><a class="btn" href="{C['hosp']}">Open RoyalStay Hospitality</a><a class="btn ghost" href="https://mrandrecloete-hub.github.io/royalstay-website/">RoyalStay website</a></div></div>
<div class="devices"><div class="dev-desk"><img src="img/royalstay-desktop2.webp" alt="RoyalStay Hospitality on a desktop computer" width="1200" height="750" loading="lazy"></div><div class="dev-row"><div class="dev-tab"><img src="img/royalstay-tablet2.webp" alt="RoyalStay Hospitality on a tablet" width="600" height="800" loading="lazy"></div><div class="dev-phone"><img src="img/royalstay-phone2.webp" alt="RoyalStay Hospitality on a phone" width="520" height="1067" loading="lazy"></div></div><p class="dev-note">Desktop, tablet and phone</p></div></article>
<article class="prod soon rv"><span class="tag" style="color:var(--silver)">Coming</span><h3>The next product</h3><p style="max-width:56ch">More products are on the way. If your business has a problem that deserves its own app, tell us. The best ideas start with a real business owner.</p><div class="acts" style="justify-content:center;margin-top:10px"><a class="btn" href="contact.html">Share your idea</a></div></article></div></div></section>
<section id="pricing"><div class="wrap"><div class="head center"><span class="eyebrow rv">Prices in Namibian dollars</span><h2 class="h2 rv d1">Simple, honest pricing.</h2></div><h3 class="ptitle rv">Pesa Retail Namibia</h3><div class="pgrid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));max-width:860px;margin-left:auto;margin-right:auto"><article class="pcard2 rv"><h3>Pesa Pro</h3><p class="psub">One shop: the owner and up to 3 employees</p><div class="pprice">N$300<small> / month</small></div><p class="pyr">or N$3,000 a year (2 months free)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article><article class="pcard2 rv"><h3>Pesa Business</h3><p class="psub">Unlimited employees and branches</p><div class="pprice">N$600<small> / month</small></div><p class="pyr">or N$6,000 a year (2 months free)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article></div><p class="center note rv">Ask for access in the app. We agree on the terms with you and approve you, and then your 14 days free start. Setup and training: N$1,500 once. Pesa is for retail and shops only. Lodges and guesthouses: see RoyalStay Hospitality below.</p><h3 class="ptitle rv">RoyalStay Hospitality</h3><div class="pgrid four"><article class="pcard2 rv"><h3>RoyalStay Lite</h3><p class="psub">Per property. Up to 5 rooms: rooms, bookings and the guest bill only</p><div class="pprice">N$700<small> / month</small></div><p class="pyr">or N$7,000 a year (pay 10 months, get 12)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article><article class="pcard2 rv"><h3>RoyalStay Starter</h3><p class="psub">Per property. 6 to 10 rooms</p><div class="pprice">N$1,500<small> / month</small></div><p class="pyr">or N$15,000 a year (pay 10 months, get 12)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article><article class="pcard2 rv"><h3>RoyalStay Standard</h3><p class="psub">Per property. 11 to 30 rooms, restaurant included</p><div class="pprice">N$2,500<small> / month</small></div><p class="pyr">or N$25,000 a year (pay 10 months, get 12)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article><article class="pcard2 rv"><h3>RoyalStay Premium</h3><p class="psub">Per property. 31+ rooms or several departments: restaurant, farmstall, game drives, activities</p><div class="pprice">N$3,500<small> / month</small></div><p class="pyr">or N$35,000 a year (pay 10 months, get 12)</p><p class="ppay">Paid by bank transfer or debit order to Mula Pride Technologies CC.</p></article></div><p class="center note rv">Setup and training: N$5,000 once (N$2,000 once on Lite). Prices are per property.</p></div></section>
<section style="background:linear-gradient(180deg,transparent,rgba(255,255,255,.02),transparent)"><div class="wrap"><div class="head center"><span class="eyebrow rv">Good to know</span><h2 class="h2 rv d1">What all our products share.</h2></div><div class="cards">
<article class="card rv">{ic('off')}<h3>Offline ready</h3><p>Install from the browser and keep working when the connection drops.</p></article><article class="card g rv d1">{ic('lock')}<h3>Your records, your devices</h3><p>Saved on your own devices first, with optional syncing to your own space.</p></article><article class="card rv d2">{ic('chat')}<h3>Three languages</h3><p>English, Afrikaans and German, with more of each app translated over time.</p></article></div>
<p class="center note rv" style="margin-top:30px;max-width:78ch;margin-left:auto;margin-right:auto">Pesa records card payments, it does not process them. Tax, privacy and records wording in the apps is to be confirmed with the relevant legal bodies, authorities and entities of Namibia. The apps are not approved by any authority and are not a replacement for your accountant.</p></div></section>
{cta_band('Want Pesa or RoyalStay for your business?', 'We set you up, move your data across and train your team.', 'Get in touch')}'''

# ---------------------------------------------------------------- contact
contact_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Contact</div><span class="eyebrow">Contact</span><h1>Let us talk.</h1><p class="lead">Tell us about your business, your idea or your problem. We read every message.</p></div></section>
<section><div class="wrap contact"><div><h2 class="h2" style="font-size:32px">Get in touch.</h2><p class="lead" style="font-size:17px">Write to us, or fill in the form and send it on WhatsApp or by email.</p>
<div class="clist"><div class="citem">{ic('chat','g')}<div><b>WhatsApp</b><a href="https://wa.me/{C['whatsapp']}" target="_blank" rel="noopener">{C['whatsapp_show']}</a></div></div><div class="citem">{ic('mail')}<div><b>Email</b><a href="mailto:{C['email']}">{C['email']}</a></div></div><div class="citem">{ic('pin','g')}<div><b>Office</b><span>{C['address']}</span></div></div><div class="citem">{ic('layers')}<div><b>Our products</b><span><a href="{C['retail']}">Pesa Retail Namibia</a> and <a href="{C['hosp']}">RoyalStay Hospitality</a></span></div></div></div></div>
<div class="panel"><form id="contactForm" novalidate><div class="f2"><div><label for="cfName">Your name</label><input id="cfName" autocomplete="name" required></div><div><label for="cfMail">Your email</label><input id="cfMail" type="email" autocomplete="email" required></div></div>
<div class="f2"><div><label for="cfPhone">Phone (optional)</label><input id="cfPhone" type="tel" autocomplete="tel"></div><div><label for="cfFirm">Business (optional)</label><input id="cfFirm" autocomplete="organization"></div></div>
<div><label for="cfTopic">What is it about?</label><select id="cfTopic"><option>Pesa Retail Namibia</option><option>RoyalStay Hospitality</option><option>A custom app or system</option><option>Consultancy</option><option>Training</option><option>Licensing or a partnership</option><option>Something else</option></select></div>
<div><label for="cfMsg">Your message</label><textarea id="cfMsg" required></textarea></div><div id="cfErr" role="alert" style="color:var(--red2);font-size:14px"></div>
<div style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn" type="submit">Send on WhatsApp {sv('arrow')}</button><button class="btn ghost" type="button" id="cfByMail">Send by email</button></div>
<div id="cfOk" hidden style="margin-top:14px"><p class="note" style="margin:0 0 10px"><b>Your message is ready.</b> Choose how to send it to {C['email']}, then press send there.</p><div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn ghost" id="cfGmail" href="#" target="_blank" rel="noopener">Open Gmail</a><a class="btn ghost" id="cfApp" href="#">Open my email app</a><button class="btn ghost" type="button" id="cfCopy">Copy the message</button></div></div><p class="note">This website does not store or send your message. It prepares it for your own WhatsApp or email.</p></form></div></div></section>
{faq_section}'''

# ---------------------------------------------------------------- legal
privacy_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Privacy</div><h1>Privacy</h1><p class="lead">Short and plain. This website collects nothing.</p></div></section>
<section><div class="wrap prose"><h2 style="margin-top:0">This website</h2><p>This website does not use cookies, tracking, analytics or advertising. It does not collect your name or any other information. The contact form only prepares a message for your own WhatsApp or email. This website does not store or send it. It goes to us only when you press send in WhatsApp or in your email.</p>
<h2>If you write to us</h2><p>If you email us, we receive what you send, such as your name, your email address and your message. We use it to reply to you and to run our business. We do not sell it.</p>
<h2>Our apps</h2><p>Pesa Retail Namibia and RoyalStay Hospitality keep your records on your own devices first. Each app has its own terms, privacy and support pages inside the app. Optional syncing goes to a space that you set up and control.</p>
<h2>Questions</h2><p>Write to <a href="mailto:{C['email']}" style="color:var(--green2)">{C['email']}</a>.</p>
<p class="note">How personal data is handled, and for how long records are kept, is to be confirmed with the relevant legal bodies, authorities and entities of Namibia. This page is a plain description, not legal advice.</p></div></section>'''
terms_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Terms</div><h1>Terms of use</h1><p class="lead">The simple rules for using this website.</p></div></section>
<section><div class="wrap prose"><h2 style="margin-top:0">Using this website</h2><p>This website is provided to tell you about {C['company']} and its products. You may read it, link to it and share it. Please do not copy its content or its logo to pass it off as your own.</p>
<h2>Ownership</h2><p>The name, logo, text, pictures and designs on this website belong to {C['company']} unless it says otherwise. All rights reserved. The apps have their own terms inside each app.</p>
<h2>No promises beyond what we say</h2><p>We work hard to keep this website correct, but it may change without notice. Descriptions of products are general and the apps are the final word on what they do. Nothing here is legal, tax or accounting advice, and nothing here says that any product is approved by any authority.</p>
<h2>Our status</h2><p>{html.escape(C['status'])}</p>
<h2>Law</h2><p>These terms are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.</p></div></section>'''

# ---------------------------------------------------------------- documents
# To show a document: save its PDF in mula/docs/ (a copy without ID numbers or private addresses), set 'file' to its name and the status to 'issued'.
DOC_STATUS = {'issued': ('Issued', 'ok'), 'published': ('Published by us', 'ok'), 'progress': ('In progress', 'wip'), 'planned': ('Planned', 'plan'), 'private': ('Kept on file, private', 'plan')}
DOCS = [
 ('Registration', 'Name reservation', 'Reservation of the name Mula Pride Technologies CC, approved by the Registrar of Companies and Close Corporations on 26 November 2026 and valid until 25 January 2027. The name of the person who applied is hidden.', 'issued', 'bipa-name-reservation.pdf'),
 ('Registration', 'Founding statement (form CC1)', 'The founding statement for the Close Corporation. It holds the personal details of the members, so it is kept on file and not published here.', 'private', ''),
 ('Registration', 'Good Standing Certificate', 'Certificate number 62381, issued by the Registrar of Companies and Close Corporations on 11 December 2026. It says Mula Pride Technologies CC is in good standing with all annual duties payable under the Close Corporations Act, and is valid from 11 December 2026 to 28 February 2027, unless confirmed otherwise in writing.', 'issued', 'bipa-good-standing-certificate.pdf'),
 ('Registration', 'Certificate of incorporation', 'BIPA lists the corporation as registered. A copy of the certificate, without private personal data, will be shown here when it is ready.', 'progress', ''),
 ('Registration', 'Registration number', 'Registered with BIPA as Mula Pride Technologies CC, registration number CC/2026/14761, registered on 7 December 2026, shown as REGISTERED on the BIPA company search. Member details are personal and are not published here.', 'published', ''),
 ('Tax and compliance', 'Income tax registration', 'Taxpayer registration of the corporation was submitted on the tax authority e-Portal on 11 December 2026. It is awaiting the outcome; this page will say Issued only once the registration is confirmed. To be confirmed with the relevant legal bodies, authorities and entities of Namibia.', 'progress', ''),
 ('Tax and compliance', 'VAT registration, if it applies', 'Whether and when VAT registration applies is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.', 'planned', ''),
 ('Tax and compliance', 'Social Security registration', 'Registration as an employer, if and when staff are employed. To be confirmed with the relevant authorities.', 'planned', ''),
 ('Intellectual property', 'Trademark registrations', 'Protection of the names Mula Pride, Pesa Retail Namibia and RoyalStay Hospitality, with the relevant authority.', 'planned', ''),
 ('Intellectual property', 'Software licence terms for partners', 'The licence terms for partners who use the Pesa products under their own relationship.', 'planned', ''),
 ('Policies', 'Website privacy notice', 'How this website handles anything you send us. This website collects nothing by itself.', 'published', 'privacy.html'),
 ('Policies', 'Website terms of use', 'The simple rules for using this website.', 'published', 'terms.html'),
]
def doc_card(i, row):
    cat, t, d, st, f = row
    lab, cls = DOC_STATUS[st]
    act = ''
    if f.endswith('.pdf') and os.path.exists(os.path.join(ROOT, 'docs', f)):
        act = '<div class="acts"><a class="btn sm" href="docs/%s" target="_blank" rel="noopener">View %s</a><a class="btn sm ghost" href="docs/%s" download>Download</a></div>' % (f, sv('arrow'), f)
    elif f.endswith('.html'):
        act = '<div class="acts"><a class="btn sm ghost" href="%s">Read it %s</a></div>' % (f, sv('arrow'))
    elif st == 'private':
        act = '<p class="soonnote">Available to those entitled to it, on request.</p>'
    elif st == 'issued':
        act = '<p class="soonnote">Copy to be added here.</p>'
    else:
        act = '<p class="soonnote">Appears here when it is ready.</p>'
    return '<article class="doc rv d%d" data-cat="%s"><div class="dtop"><span class="dico">%s</span><span class="badge %s">%s</span></div><h3>%s</h3><p>%s</p>%s</article>' % (i % 3, cat, ic('file'), cls, lab, t, d, act)
doc_cats = []
for r in DOCS:
    if r[0] not in doc_cats: doc_cats.append(r[0])
documents_page = f'''
<section class="phero"><div class="wrap"><div class="crumbs"><a href="index.html">Home</a> / Documents</div><span class="eyebrow">Documents</span><h1>Approved documents.</h1><p class="lead">The official documents of {C['company']}, in one place. A document is shown as issued only after the authority concerned has issued it to us.</p></div></section>
<section><div class="wrap"><div class="jump rv" id="docFilter"><a href="#" data-f="" class="on">All</a>{''.join('<a href="#" data-f="%s">%s</a>' % (c, c) for c in doc_cats)}</div>
<div class="docs">{''.join(doc_card(i, r) for i, r in enumerate(DOCS))}</div>
<p class="center note rv" style="margin-top:34px;max-width:80ch;margin-left:auto;margin-right:auto">Status: {html.escape(C['status'])} Nothing on this page is legal advice. Tax, privacy, licence and records matters are to be confirmed with the relevant legal bodies, authorities and entities of Namibia. Copies shown here leave out ID numbers and private addresses.</p></div></section>
<section><div class="wrap"><div class="band rv"><h2>Need a document for a bank, a tender or a partner?</h2><p>Write to us and we will send what you need, with the personal details left out unless the other side is entitled to them.</p><a class="btn" href="contact.html">Request a document {sv("arrow")}</a></div></div></section>'''

pages = {
 'index.html': ('Mula Pride Technologies CC | Software, consultancy and apps for Namibian business', 'Mula Pride Technologies CC is the Namibian technology company behind Pesa Retail Namibia and RoyalStay Hospitality. Software, consultancy, licensing, training and support.', home),
 'about.html': ('About | Mula Pride Technologies CC', 'The story, mission, vision and values of Mula Pride Technologies CC, the mother company of the Pesa family of products, based in Windhoek, Namibia.', about),
 'services.html': ('Services | Mula Pride Technologies CC', 'Software development, business and technology consultancy, IT implementation, licensing and intellectual property, training and support from Mula Pride Technologies CC.', services_page),
 'products.html': ('Products | Pesa Retail Namibia and RoyalStay Hospitality', 'Pesa Retail Namibia for shops and RoyalStay Hospitality for lodges, hotels, restaurants and bars: offline ready apps, from Mula Pride Technologies CC.', products_page),
 'contact.html': ('Contact | Mula Pride Technologies CC', 'Contact Mula Pride Technologies CC in Windhoek, Namibia about Pesa, custom software, consultancy, training or a partnership.', contact_page),
 'documents.html': ('Approved documents | Mula Pride Technologies CC', 'The official documents of Mula Pride Technologies CC: registration, tax, intellectual property and policies, with the status of each.', documents_page),
 'privacy.html': ('Privacy | Mula Pride Technologies CC', 'This website collects nothing. How Mula Pride Technologies CC handles anything you send by email.', privacy_page),
 'terms.html': ('Terms of use | Mula Pride Technologies CC', 'The terms for using the Mula Pride Technologies CC website.', terms_page),
}
for f, (t, d, b) in pages.items():
    open(os.path.join(ROOT, f), 'w', encoding='utf-8').write(_v(page(f, t, d, b)))
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join('<url><loc>%s%s</loc></url>\n' % (C['base'], '' if f == 'index.html' else f) for f in pages) + '</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nSitemap: %ssitemap.xml\n' % C['base'])
print('wrote', len(pages), 'pages')

demos.build(ROOT)
