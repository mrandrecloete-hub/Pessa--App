# Builds the RoyalStay website in /lodge/ (index, terms, privacy, refunds). css, js and img are edited by hand. Run: python3 tools/build_lodge_site.py
import json,html,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
D=R+'lodge/'
APP='https://app.pesanamibia.com/royalstay/'
WA='https://wa.me/264836768512?text=Hello%2C%20I%20would%20like%20to%20try%20RoyalStay%20at%20my%20lodge.'
URL='https://pesanamibia.com/lodge/'
DESC='RoyalStay runs your lodge from one app, made in Namibia: bookings, front desk, housekeeping, restaurant, bar, stock and invoices, with Blaze, an assistant who does the work with you. Works offline. 14 days free.'
def ph(n,a): return f'<img src="img/app-{n}.webp" width="568" height="1099" alt="{a}" loading="lazy">'
def panel(i,t,h,p,li,pics):
    return f'''<div class="panel{' on' if i==1 else ''}" id="p{i}" role="tabpanel" aria-labelledby="t{i}"{'' if i==1 else ' hidden'}><div><h3>{h}</h3><p class="lead">{p}</p><ul class="checks">{''.join('<li>'+x+'</li>' for x in li)}</ul></div><div class="pics">{''.join(ph(*x) for x in pics)}</div></div>'''
T=[('Front desk','Every room, every night.','See who is in, who arrives and which room is free. Tap an open night to book it.',['Room calendar with the free rooms counted for every day','RoyalStay stops you when a room is already taken','Waiting list that finds a room when one comes free','Season prices, groups, deposits and rooms on hold'],[('book','RoyalStay room calendar with bookings'),('stay','A guest bill in RoyalStay')]),
('Restaurant and bar','Order at the table, charge to the room.','Open a tab for a table, the bar or a room. The kitchen sees the order, and the stock goes down when you charge.',['Tables, tabs and table reservations','Kitchen and bar board with new orders on top','Meals on the guest bill, paid at check out','What a plate really costs you, by weight'],[('tables','Open tables and tabs in RoyalStay'),('kds','The kitchen and bar board')]),
('Housekeeping','The right room first.','A room that a guest arrives for today goes to the top of the list. Share the rooms fairly between the cleaners in one tap.',['To clean, clean and inspected, at a glance','Every cleaner sees only their own rooms','Repairs reported on the spot','Lost and found, with the guest who had the room'],[('house','Room cleaning in RoyalStay'),('rooms','Rooms and their status')]),
('Guests','Know who is coming.','Stays, food needs and notes for every guest. RoyalStay writes the message, you read it and send it.',['Messages before arrival, during the stay and after','The day sheet: arrivals, departures, meals and allergies','Booking request page that sends to your WhatsApp','Calendar links with Airbnb and Booking.com'],[('msg','Messages to guests in RoyalStay'),('day','The day sheet')]),
('Money','The month, sorted.','Occupancy, average rate and room income, next to your sales, expenses and books.',['Invoices and receipts with your own logo, as PDF','Occupancy and tourism levy figures for the month','Profit and loss, balance sheet and VAT working figures','End of day summary and cash up'],[('rep','Occupancy and levy report'),('stock','The stock list')])]
FAQ=[('What kind of business is it for?','Lodges, guest houses, hotels, bed and breakfasts and campsites, with or without a restaurant, bar, spa or shop.','lodge guesthouse hotel campsite camping backpackers restaurant bar kind business bnb'),
('How do I get access?','Open RoyalStay and ask for access. You send us a short message on WhatsApp or by email, we agree on the terms together, and when we approve you, RoyalStay opens and your 14 days start.','access start begin join sign register request approve account trial free try'),
('What does RoyalStay cost?','From N$500 a month for up to 5 rooms, to N$2,500 a month for a large lodge with several departments. A year costs 10 months. Setup and training is paid once: N$1,000 on Lite and N$2,500 on the other plans.','cost price prices much pay month monthly fee year yearly plan cheap expensive setup training'),
('Do I need internet?','Not for bookings, bills, stock and reports on the device you are using. You need internet to open it the first time, to share records between devices, to send email or WhatsApp, and for some of what Blaze does.','internet offline online data wifi network connection signal load shedding power'),
('Can two people book the same room?','RoyalStay checks every booking before it is saved and stops you when the room is taken. Two devices without internet can still sell the same night before they share records. When they do, RoyalStay shows the clash so that you can fix it.','double booking overbook clash same room twice'),
('Does it link to Booking.com and Airbnb?','Yes, with calendar links. A night booked there is closed here, and a night booked here is closed there. The booking sites decide how often they look at the link, so check a last minute booking on both sides. It is not an instant channel manager.','booking.com airbnb channel manager calendar sync ical link sites online nightsbridge'),
('Does it take card payments?','No. RoyalStay records cash, card, bank transfer and mobile wallet payments on the bill. You take the card on your own machine.','card payments swipe visa bank speedpoint machine wallet eft'),
('What can Blaze do?','Ask in plain words who arrives, which rooms are free or what is low, and Blaze looks in your own records. Blaze also books rooms, checks guests in and adds things to a bill. You see the plan first and press Confirm. Blaze can be wrong, so check anything important.','blaze assistant ai robot smart ask voice automatic agent agents'),
('Does it replace my accountant?','No. RoyalStay keeps the books and gives working figures for VAT and the tourism levy. Confirm them with your accountant, NamRA and the Namibia Tourism Board. RoyalStay is not approved by any authority.','vat tax namra accountant levy ntb tourism official books report approved'),
('Which devices does it run on?','Any phone, tablet or computer with a modern browser: Android, iPhone, Windows, Mac and Chromebook. You install it from the browser, no store needed.','device devices computer laptop iphone android tablet windows mac install download playstore'),
('Can I bring my old lists?','Yes. Guests and products come in from a spreadsheet saved as CSV. We help you with rooms, prices and coming bookings during setup.','import move excel spreadsheet old system data switch csv'),
('Which languages does it speak?','English, Afrikaans and German. You choose in Settings.','language languages afrikaans german deutsch english oshiwambo'),
('What if I stop paying?','Your licence works until the end of the period you paid for, plus 7 days. Then RoyalStay locks, but your records stay where they are and you can still download a backup.','stop paying cancel late lock locked grace refund'),
('Who can see my records?','Your records are kept on your own devices. If you switch on online options, such as log in from other devices, some information goes through or is kept on our server. We do not sell it.','privacy private safe secure security data records see spy steal hacked'),
('Can I speak to a person?','Yes. Message us on WhatsApp at 083 676 8512 or email [EMAIL].','speak person call phone contact whatsapp email number support help human talk')]
ST=[('Reception','Bookings, day sheet, check in and out, guests and online requests.'),('Restaurant','Tables, table reservations, menu, kitchen board and plate costs.'),('Bar','Tabs, drink stock and the profit on drinks.'),('Housekeeping','Rooms to clean, inspections, repairs and lost items.'),('Activities','Game drives and tours, booked and added to the room bill.'),('Spa','Appointments and treatments, charged to the room or paid.'),('Shops','A farmstall and curio till, in the same stock list. Included in Premium.'),('Management','Reports, staff, licence dates, the levy and an activity log.')]
LD={"@context":"https://schema.org","@type":"SoftwareApplication","name":"RoyalStay","alternateName":"RoyalStay Hospitality","applicationCategory":"BusinessApplication","operatingSystem":"Any, runs in a web browser","url":URL,"image":URL+"img/og.jpg?v=5","description":DESC,"publisher":{"@type":"Organization","name":"Mula Pride Technologies CC","url":"https://pesanamibia.com/mula/"}}
def head(title,desc,extra=''):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#050B22">
<link rel="icon" type="image/png" href="img/favicon.png"><link rel="apple-touch-icon" href="img/apple-touch-icon.png">
<link rel="preload" href="fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/site.css?v=9">
{extra}<script>document.documentElement.classList.add("js")</script>
</head>
<body>
'''
BR='<a class="brand" href="{h}" aria-label="RoyalStay home"><img src="img/logo.png" width="36" height="36" alt=""><span>RoyalStay<small>Run your whole property from one app</small></span></a>'
FOOT=f'''<footer><div class="wrap"><div class="foot">
<div>{BR.format(h='./')}<p>Proudly Namibian product. Est. 2026, Windhoek, Namibia.</p><p>By Mula Pride Technologies CC, registration number CC/2026/14761.</p></div>
<div><h4>Talk to us</h4><a href="{WA}" target="_blank" rel="noopener">WhatsApp 083 676 8512</a><a href="mailto:[EMAIL]">[EMAIL]</a></div>
<div><h4>RoyalStay</h4><a href="{APP}">Open the app</a><a href="./#install">Install</a><a href="./#prices">Prices</a><a href="https://pesanamibia.com/mula/">Mula Pride Technologies</a><a href="https://pesanamibia.com/">Pesa, for shops</a></div>
<div><h4>Read</h4><a href="terms.html">Terms of service</a><a href="privacy.html">Privacy</a><a href="refunds.html">Refunds and cancellation</a></div></div>
<div class="fine"><span>&copy; 2026 RoyalStay Hospitality. All rights reserved.</span><span>Pictures of the app show an invented lodge and invented guests. Tax, levy and records wording is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.</span></div></div></footer>
'''
og=f'''<link rel="canonical" href="{URL}">
<meta property="og:type" content="website"><meta property="og:title" content="RoyalStay | Your lodge, run from one app"><meta property="og:description" content="{DESC}"><meta property="og:image" content="{URL}img/og.jpg?v=5"><meta property="og:url" content="{URL}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(LD)}</script>
'''
P=head('RoyalStay | Lodge and guest house software, made in Namibia',DESC,og)+f'''<a class="skip" href="#top">Skip to the content</a>
<header class="nav"><div class="wrap">{BR.format(h='#top')}
<nav id="menu" aria-label="Main"><a href="#features">Features</a><a href="#blaze">Blaze</a><a href="#prices">Prices</a><a href="#install">Install</a><a href="#faq">Questions</a><a href="https://pesanamibia.com/">Pesa</a></nav>
<a class="btn btn-gold" href="{APP}">Open RoyalStay</a>
<button class="burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div></header>
<main id="top">
<section class="hero"><div class="wrap hero-grid"><div>
<h1>Every room, every guest, <span>one app.</span></h1>
<p class="lead">RoyalStay runs the front desk, the kitchen, the housekeeping and the books of your lodge. Made in Namibia, and it keeps working when the internet does not.</p>
<div class="cta-row"><a class="btn btn-gold" href="{APP}">Ask for 14 days free</a><a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">WhatsApp us</a></div>
<p class="small">No card needed. English, Afrikaans and German.</p></div>
<div><div class="desk" role="group" aria-label="Example front desk you can try">
<div class="d-top"><div class="ring" id="dRing" aria-hidden="true"></div><div><small>Full tonight</small><b id="dOcc">2 of 5 rooms</b></div><div><small>Booked this week</small><b id="dSum">N$0.00</b></div></div>
<div class="d-scroll"><div class="d-grid" id="dGrid"></div></div>
<div class="d-low"><div class="d-bill" id="dBill"></div><div class="d-act"><button type="button" id="dIn">Check in</button><button type="button" id="dEat">Add dinner</button><button type="button" id="dPay">Take payment</button></div></div>
<div class="d-say" id="dSay" role="status">This is a working example. Tap an open night to book it.</div></div>
<p class="d-note">Example lodge with example prices. Nothing is saved. <button type="button" id="dNew">Start again</button></p></div>
</div></section>
<section class="facts"><div class="wrap"><div><div><b>Works offline</b><span>Book and bill without internet</span></div></div><div><div><b>Every department</b><span>From reception to the bar</span></div></div><div><div><b>From N$500</b><span>A month, for the whole property</span></div></div><div><div><b>Any device</b><span>Phone, tablet or computer</span></div></div></div></section>

<section class="lt" id="features"><div class="wrap"><div class="top rv"><h2 class="h2">A day at the lodge, handled.</h2><p class="lead">Choose a department and see how RoyalStay does it.</p></div>
<div class="tabs" role="tablist" aria-label="RoyalStay features">{''.join(f'<button role="tab" id="t{i}" aria-controls="p{i}" aria-selected="{"true" if i==1 else "false"}"{"" if i==1 else " tabindex=-1"}>{t[0]}</button>' for i,t in enumerate(T,1))}</div>
{''.join(panel(i,*t) for i,t in enumerate(T,1))}
</div></section>

<section class="blz" id="blaze"><div class="wrap"><div class="b-grid"><div class="rv"><div class="b-head"><img src="img/blaze.webp" width="512" height="512" alt="Blaze, the RoyalStay assistant"><h2 class="h2">Tell Blaze. Blaze does it.</h2></div>
<p class="lead">Say what you need in plain words. Blaze shows you the plan, waits for your Confirm, then fills in the page while you watch.</p>
<div class="bpick" id="bPick" role="group" aria-label="Choose an example"></div></div>
<div class="chat rv"><div class="blog" id="bLog" aria-live="polite"></div></div></div>
<div class="b-shot rv"><figure>{ph('home','The RoyalStay dashboard with a hint from Blaze')}<figcaption>Every morning you see what needs a person.</figcaption></figure><figure>{ph('check','Blaze lists what the agents found')}<figcaption>Ask for the whole lodge and the agents check every page.</figcaption></figure><figure>{ph('agents','The agents at work in RoyalStay')}<figcaption>Each main page has its own agent, busy as long as RoyalStay is open.</figcaption></figure></div>
</div></section>

<section class="lt"><div class="wrap"><div class="top rv"><h2 class="h2">Each team sees its own work.</h2><p class="lead">Everyone gets their own login. A cleaner sees rooms, a waiter sees tables, and only owners and managers see the money.</p></div>
<div class="teams rv">{''.join(f'<div><h3>{a}</h3><p>{b}</p></div>' for a,b in ST)}</div></div></section>

<section class="ask" id="faq"><div class="wrap"><div class="ask-grid"><div><h2 class="h2">Ask before you decide.</h2><p class="lead">Type your question about RoyalStay and get the answer here. If it is not on this page, your question goes to us on WhatsApp.</p></div>
<div class="chat"><div class="log" id="log" role="log" aria-live="polite"><div class="bub ai">Hello. What would you like to know about RoyalStay?</div></div>
<div class="qs" id="qs"><button type="button">What does it cost?</button><button type="button">Do I need internet?</button><button type="button">Does it link to Booking.com?</button></div>
<form class="askf" id="askf"><input id="askq" autocomplete="off" maxlength="200" aria-label="Your question" placeholder="Type your question"><button class="btn btn-gold" type="submit">Ask</button></form></div></div>
<div class="faq">{''.join(f'<details data-k="{k}"><summary>{q}</summary><p>{a}</p></details>' for q,a,k in FAQ)}</div></div></section>

<section class="lt" id="prices"><div class="wrap"><div class="top rv"><h2 class="h2">What the RoyalStay app costs.</h2><p class="lead">The lodge owner pays this to use the RoyalStay software. One price covers the whole property, with no commission on your bookings.</p></div>
<div class="pick"><div><div class="field col"><div class="rng"><b><label for="rooms">How many rooms do you have?</label></b><output id="rn" for="rooms">8</output></div><input type="range" id="rooms" min="1" max="41" value="8"></div>
<div class="field col"><b>What do you run?</b><div class="sw wide" id="srun"><button type="button" aria-pressed="true">Rooms</button><button type="button" aria-pressed="false">Rooms and restaurant</button><button type="button" aria-pressed="false">Several departments</button></div></div>
<div class="field"><b>How you pay<small>A year costs 10 months</small></b><div class="sw" id="sw"><button type="button" aria-pressed="true">Monthly</button><button type="button" aria-pressed="false">Yearly</button></div></div></div>
<div class="ans" aria-live="polite"><p class="for">Your plan for the app</p><h3 id="pn">RoyalStay Starter</h3><p id="pw">For a property with 6 to 10 rooms.</p><div class="price"><span id="pp">N$950</span><small id="pu"> a month for the app</small></div><p class="sv" id="ps">Pay by the year and save N$1,900.</p><ul class="plan"><li id="pl">6 to 10 rooms</li><li id="pt">5 staff logins</li><li id="po">Setup and training N$2,500 once</li></ul><a class="btn btn-gold" href="{APP}">Ask for 14 days free</a></div></div>
<div class="tw"><table class="plans"><thead><tr><th scope="col">Plan</th><th scope="col">For</th><th scope="col">A month</th><th scope="col">A year</th><th scope="col">Setup, once</th></tr></thead><tbody><tr><th scope="row">Lite</th><td>Up to 5 rooms: rooms, bookings and billing only</td><td>N$500</td><td>N$5,000</td><td>N$1,000</td></tr><tr><th scope="row">Starter</th><td>6 to 10 rooms</td><td>N$950</td><td>N$9,500</td><td>N$2,500</td></tr><tr><th scope="row">Standard</th><td>11 to 30 rooms, restaurant included</td><td>N$1,650</td><td>N$16,500</td><td>N$2,500</td></tr><tr><th scope="row">Premium</th><td>31 rooms or more, or several departments</td><td>N$2,500</td><td>N$25,000</td><td>N$2,500</td></tr></tbody></table></div>
<p class="under">These are prices for the RoyalStay app, per property. You pay by bank transfer to Mula Pride Technologies CC.</p>
<div class="fraud" role="note"><h3>Beware of fake bank details</h3><p>Our account is locked. We release it only after you ask and we approve. If a message, email or call gives you other or new bank details, do not pay. Phone us first on +264 83 676 8512.</p><a class="btn btn-ghost" href="https://pesanamibia.com/mula/bank.html">Ask for our bank confirmation</a></div>
<ol class="startl"><li><h3>Ask for access</h3><p>Open RoyalStay and send us a short message on WhatsApp or by email.</p></li><li><h3>We agree</h3><p>We talk about your lodge and the terms, then approve you.</p></li><li><h3>Try it for 14 days</h3><p>Add your rooms and work with your own bookings.</p></li><li><h3>Choose your plan</h3><p>Pay, get your licence key and carry on. Nothing is deleted.</p></li></ol></div></section>

<section class="lt" id="install" style="padding-top:0"><div class="wrap two"><div><h2 class="h2">Put it at reception today.</h2><p class="lead">No app store needed. RoyalStay installs from your browser and opens with its own icon.</p><div class="dtabs" role="tablist" aria-label="Choose your device"><button role="tab" id="d1t" aria-controls="d1" aria-selected="true">Android</button><button role="tab" id="d2t" aria-controls="d2" aria-selected="false" tabindex="-1">iPhone and iPad</button><button role="tab" id="d3t" aria-controls="d3" aria-selected="false" tabindex="-1">Computer</button></div>
<div class="dpanel on" id="d1" role="tabpanel" aria-labelledby="d1t"><ol class="steps"><li><span>Open <b>RoyalStay</b> in <b>Chrome</b> with the button on this page.</span></li><li><span>Tap the <b>three dots</b> at the top right, then <b>Install app</b> (or <b>Add to Home screen</b>).</span></li><li><span>Tap <b>Install</b>. Open it once with internet so it can save itself for offline use.</span></li></ol></div>
<div class="dpanel" id="d2" role="tabpanel" aria-labelledby="d2t" hidden><ol class="steps"><li><span>Open <b>RoyalStay</b> in <b>Safari</b>.</span></li><li><span>Tap the <b>Share</b> button (the square with an arrow), scroll down and tap <b>Add to Home Screen</b>.</span></li><li><span>Tap <b>Add</b>, then open RoyalStay from the home screen once with internet.</span></li></ol></div>
<div class="dpanel" id="d3" role="tabpanel" aria-labelledby="d3t" hidden><ol class="steps"><li><span>Open <b>RoyalStay</b> in <b>Chrome</b> or <b>Edge</b>.</span></li><li><span>Click the <b>install icon</b> at the right of the address bar.</span></li><li><span>RoyalStay opens in its own window. Pin it to the taskbar or dock.</span></li></ol></div></div>
<div class="getbox"><h3>Scan with your phone</h3><div class="qr"><img src="img/qr.svg" width="216" height="216" alt="QR code that opens RoyalStay" loading="lazy"></div><a class="btn btn-gold" href="{APP}">Open RoyalStay here</a></div></div></section>

<section class="trust" id="quality"><div class="wrap rv"><h2 class="h2">Quality you can count on.</h2><ul class="qual"><li><h3>Tested before every update</h3><p>More than 100 automatic test runs check RoyalStay before a new version goes live.</p></li><li><h3>The bill must agree</h3><p>Rooms, meals, payments and the books are tested against each other, to the cent.</p></li><li><h3>Your records stay yours</h3><p>They are kept on your own devices, and you can download a backup whenever you like.</p></li><li><h3>A person answers</h3><p>Message us on WhatsApp at 083 676 8512 or by email. You talk to the people who make RoyalStay.</p></li><li><h3>A registered company</h3><p>Mula Pride Technologies CC, Windhoek. BIPA number CC/2026/14761.</p></li><li><h3>No false claims</h3><p>RoyalStay is not approved by any authority, and no software is perfectly secure. Back up often.</p></li></ul></div></section>
<section class="final"><div class="wrap"><h2 class="h2">Give your lodge one place to work.</h2><p class="lead">Ask for access today and try RoyalStay for 14 days.</p><div class="cta-row"><a class="btn btn-gold" href="{APP}">Ask for 14 days free</a><a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">WhatsApp us</a></div></div></section>
</main>
{FOOT}<script src="js/site.js?v=6"></script>
</body>
</html>
'''
import sys; sys.path.insert(0,R+'tools'); from hide_mail import hide, EMAIL
open(D+'index.html','w').write(hide(P.replace('[EMAIL]',EMAIL)))
# the legal pages say exactly what the app says: one source, royalstay/docs/legal.json
J=json.load(open(R+'royalstay/docs/legal.json'))
e=lambda t:html.escape(t,quote=False)
def legal(f,k,d):
    b=''.join(f'<h2>{e(s["h"])}</h2><ul>'+''.join(f'<li>{e(x)}.</li>' if not x.rstrip().endswith('.') else f'<li>{e(x)}</li>' for x in s['items'])+'</ul>' for s in d['sections'])
    open(D+f,'w').write(hide((head(d['title']+' | RoyalStay',e(d['intro'][:150]))+f'''<header class="nav"><div class="wrap">{BR.format(h='./')}<a class="btn btn-gold" href="./">Back to the website</a></div></header>
<main class="doc"><div class="wrap"><h1>{e(d['title'])}</h1><p>Version {J['version']}{', '+J['updated'] if k!='privacy' else ''}. This is the same agreement as in the app.</p><p>{e(d['intro'])}</p>{b}<nav aria-label="More"><a href="terms.html">Terms of service</a><a href="privacy.html">Privacy</a><a href="refunds.html">Refunds and cancellation</a></nav></div></main>
{FOOT}</body>
</html>
''').replace('[EMAIL]',EMAIL)))
V=json.load(open(R+'docs/lodge_privacy.json'))['v'];V['title']='Confidentiality and privacy';VJ=J['version'];J['version']='1.6'
legal('privacy.html','privacy',V);J['version']=VJ
legal('terms.html','terms',J['docs']['terms']);legal('refunds.html','refunds',J['docs']['refunds'])
