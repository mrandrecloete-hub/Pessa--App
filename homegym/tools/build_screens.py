#!/usr/bin/env python3
"""Builds homegym/screens/*.html. Static visual screens: the figures shown are sample
content for design review only, not app data."""
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'screens')
os.makedirs(OUT, exist_ok=True)

def I(n, c=''): return f'<i class="i i-{n} {c}"></i>'

def page(name, bgp, body, nav=None, title='HomeGym Pro'):
    navh = ''
    if nav:
        items = [('home', 'Home', 'home'), ('workouts', 'Workouts', 'workouts'), None, ('progress', 'Progress', 'progress'), ('profile', 'Profile', 'profile')]
        parts = []
        for it in items:
            if it is None:
                parts.append(f'<a class="mid {"on" if nav=="coach" else ""}" href="ai-coach.html" aria-label="AI Coach">{I("coach","l")}</a>')
            else:
                k, lab, ic = it
                parts.append(f'<a class="{"on" if nav==k else ""}" href="#">{I(ic)}<span>{lab}</span></a>')
        navh = f'<nav class="nav" aria-label="Main">{"".join(parts)}</nav>'
    html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=390,initial-scale=1">
<title>{title}</title><link rel="stylesheet" href="../css/hgp.css"><link rel="stylesheet" href="../css/icons.css"></head><body>
<div class="bg" style="background-image:url(../assets/backgrounds/{bgp})"></div>
<div class="sb"><span>9:41</span><span>5G<i></i></span></div>
{body}{navh}</body></html>'''
    open(os.path.join(OUT, name + '.html'), 'w').write(html)

def spark(pts, color='#B7FF00', fill=True):
    d = ' '.join(f'{x},{y}' for x, y in pts)
    area = f'<polygon points="{d} {pts[-1][0]},46 {pts[0][0]},46" fill="url(#sg)"/>' if fill else ''
    return f'<svg viewBox="0 0 100 46" preserveAspectRatio="none"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{color}" stop-opacity=".5"/><stop offset="1" stop-color="{color}" stop-opacity="0"/></linearGradient></defs>{area}<polyline points="{d}" fill="none" stroke="{color}" stroke-width="1.8" stroke-linejoin="round" style="filter:drop-shadow(0 0 3px {color})"/></svg>'

def bars(vals):
    return '<svg viewBox="0 0 100 46" preserveAspectRatio="none">' + ''.join(
        f'<rect x="{6+i*11}" y="{46-v}" width="7" height="{v}" rx="2" fill="{"#B7FF00" if i%3 else "#D4FF3D"}" opacity="{.55+i*.05:.2f}"/>' for i, v in enumerate(vals)) + '</svg>'

def ring(pct, size=84, stroke=9, label='', sub=''):
    r = (size - stroke) / 2
    c = 2 * 3.14159 * r
    return f'''<div class="ring" style="width:{size}px;height:{size}px"><svg width="{size}" height="{size}"><defs><linearGradient id="rg{size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00D26A"/><stop offset="1" stop-color="#D4FF3D"/></linearGradient></defs>
<circle cx="{size/2}" cy="{size/2}" r="{r}" stroke="rgba(255,255,255,.08)" stroke-width="{stroke}" fill="none"/>
<circle cx="{size/2}" cy="{size/2}" r="{r}" stroke="url(#rg{size})" stroke-width="{stroke}" fill="none" stroke-linecap="round" stroke-dasharray="{c*pct/100:.1f} {c:.1f}" transform="rotate(-90 {size/2} {size/2})"/></svg>
<div class="c"><b style="font-size:{size/4.2:.0f}px">{label}</b><div class="xs">{sub}</div></div></div>'''

ATH = '<img class="ath" src="../assets/illustrations/athletes-duo.svg" alt="">'

# 1 SPLASH
page('01-splash', 'splash/splash-bg.svg', f'''
<div class="scr" style="align-items:center;justify-content:center;padding:0">
 <img src="../assets/illustrations/athletes-duo.svg" alt="" style="position:absolute;top:70px;width:390px;-webkit-mask-image:linear-gradient(#000 62%,transparent 96%);mask-image:linear-gradient(#000 62%,transparent 96%)">
 <img class="pulse" src="../assets/branding/logos/logo-neon-tagline.svg" alt="HomeGym Pro" style="position:absolute;bottom:210px;width:320px">
 <div style="position:absolute;bottom:120px;width:200px"><div class="bar"><i style="width:68%"></i></div></div>
 <div class="xs" style="position:absolute;bottom:80px;letter-spacing:3px">FITNESS &#183; HEALTH &#183; WELLNESS</div>
</div>''')

# 2 LOGIN
page('02-login', 'authentication/auth-bg.svg', f'''
<div class="scr" style="padding-top:70px">
 <img src="../assets/branding/logos/logo-neon.svg" alt="HomeGym Pro" style="width:230px;align-self:center">
 <div class="h1 mt2">Welcome back</div><div class="sm mt1">Sign in to continue your programme.</div>
 <div class="col g2 mt3"><div class="field f">{I("mail")}<span>alex@example.com</span></div><div class="field">{I("lock")}<span>&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;</span></div></div>
 <div class="sm mt2" style="text-align:right;color:var(--lime)">Forgot password?</div>
 <div class="mt3"><a class="btn" href="#">Sign in</a></div>
 <div class="row g2 mt3"><div class="grow" style="height:1px;background:var(--bd)"></div><span class="xs">or continue with</span><div class="grow" style="height:1px;background:var(--bd)"></div></div>
 <div class="row g2 mt2"><a class="btn ghost" href="#" style="font-size:14px">Apple</a><a class="btn ghost" href="#" style="font-size:14px">Google</a></div>
 <div class="sm mt3" style="text-align:center">New here? <b class="lime">Create account</b></div>
</div>''')

# 3 REGISTER
page('03-register', 'authentication/auth-bg.svg', f'''
<div class="scr" style="padding-top:64px">
 <div class="row sp"><a class="ibtn" href="#">{I("back")}</a><img src="../assets/branding/logos/logo-neon.svg" alt="" style="width:110px"><span style="width:40px"></span></div>
 <div class="h1 mt3">Create your account</div><div class="sm mt1">Start free. Upgrade any time.</div>
 <div class="col g2 mt3"><div class="field f">{I("profile")}<span>Display name</span></div><div class="field">{I("mail")}<span>Email address</span></div><div class="field">{I("lock")}<span>Password</span></div></div>
 <div class="card mt2" style="padding:12px"><div class="row g2"><span class="ibtn" style="width:26px;height:26px;border-radius:8px">{I("check","s")}</span><span class="sm" style="color:var(--tx)">I am 18 or older and accept the Terms and Privacy notice.</span></div></div>
 <div class="mt3"><a class="btn" href="#">Create account</a></div>
 <div class="disc mt2">We only ask for what the app needs. Weight and body measurements are never required.</div>
</div>''')

# 4 ONBOARDING
chips = ''.join(f'<span class="pill {"on" if i in (0,2) else ""}">{t}</span>' for i, t in enumerate(['Strength', 'Cardio', 'Core', 'Mobility', 'Full body', 'Recovery']))
page('04-onboarding', 'onboarding/onboarding-bg.svg', f'''
<div class="scr" style="padding-top:64px">
 <div class="row sp"><a class="ibtn" href="#">{I("back")}</a><span class="sm lime">Step 3 of 6</span><span class="sm">Skip</span></div>
 <div class="bar mt2"><i style="width:50%"></i></div>
 <div class="h1 mt3">What do you enjoy training?</div><div class="sm mt1">Pick any. You can change this later.</div>
 <div class="row mt3" style="flex-wrap:wrap;gap:10px">{chips}</div>
 <div class="card mt3"><div class="h3">Available equipment</div><div class="row mt1" style="flex-wrap:wrap;gap:8px"><span class="pill on">Dumbbells</span><span class="pill">Resistance bands</span><span class="pill on">Bodyweight</span><span class="pill">Bench</span><span class="pill">Mat</span></div></div>
 <div class="grow"></div>
 <div style="padding-bottom:40px"><a class="btn" href="#">Continue</a></div>
</div>''')

# 5 PROGRAMME SELECTION (right phone)
ticks = ''.join(f'<div class="row sp" style="height:46px"><span class="sm" style="{"color:var(--lime);font-weight:800;font-size:15px" if n==3 else ""}">0{n}</span><span style="width:{110 if n==3 else 60}px;height:{4 if n==3 else 2}px;border-radius:9px;background:{"var(--lime)" if n==3 else "rgba(255,255,255,.25)"};{"box-shadow:0 0 14px var(--lime)" if n==3 else ""}"></span></div>' for n in (7, 6, 5, 4, 3, 2, 1))
page('05-programme', 'onboarding/onboarding-bg.svg', f'''
<div class="scr" style="padding-top:64px">
 <div class="row sp"><a class="ibtn" href="#">{I("back")}</a><span class="sm lime">10 / 10</span><span style="width:40px"></span></div>
 <div class="bar mt2"><i style="width:100%"></i></div>
 <div class="h1 mt3" style="text-align:center">Select your weekly<br>workout plan</div>
 <div class="sm mt1" style="text-align:center">How often do you plan to train each week?<br>We will build a schedule around it.</div>
 <div class="row sp mt3" style="align-items:stretch;flex:1">
  <div class="col" style="justify-content:flex-end;gap:10px"><div style="font-size:54px;font-weight:900;line-height:1;color:var(--lime);text-shadow:0 0 30px rgba(183,255,0,.6)">03<span style="font-size:18px;color:var(--tx2);font-weight:600"> days</span></div><div class="sm">Balanced. Rest days included.</div>
   <img src="../assets/illustrations/dumbbell-3d.svg" alt="" style="width:200px;margin-bottom:120px;filter:drop-shadow(0 0 20px rgba(183,255,0,.4))"></div>
  <div class="col" style="justify-content:center;width:110px">{ticks}</div>
 </div>
 <div class="row g2" style="padding-bottom:40px"><a class="btn ghost" href="#" style="width:38%">Skip</a><a class="btn" href="#">Finish</a></div>
</div>''')

# 6 DASHBOARD (middle phone)
page('06-dashboard', 'dashboard/dashboard-bg.svg', f'''
<div class="scr">
 <div class="row sp"><div class="row g2"><div class="avatar">A</div><div><div class="h3">Hi Alex</div><div class="xs">Saturday, 2 May</div></div></div><div class="row g1"><span class="ibtn">{I("bell")}</span><span class="ibtn">{I("gear")}</span></div></div>
 <div class="scroll">
 <div class="sec"><span class="h3">Body Focus Area</span><a href="#">View all</a></div>
 <div class="chips"><span class="pill on">Shoulders</span><span class="pill">Chest</span><span class="pill">Core</span><span class="pill">Legs</span></div>
 <div class="hero mt2 rise"><div class="tx"><div class="h2 it" style="font-style:normal">Daily Exercise</div><div class="sm mt1">16 mins &#124; Beginner</div><span class="ibtn mt2" style="display:grid">{I("arrow")}</span></div>{ATH}</div>
 <div class="row mt2" style="justify-content:center;gap:10px"><span class="ibtn" style="width:26px;height:26px">{I("back","s")}</span><span class="ibtn" style="width:26px;height:26px;transform:scaleX(-1)">{I("back","s")}</span></div>
 <div class="sec" style="margin-top:12px"><span class="h3">My Report</span></div>
 <div class="tiles">
  <div class="tile"><div class="k">Workouts</div><div class="v">86</div>{spark([(0,36),(20,30),(40,34),(60,20),(80,24),(100,10)])}</div>
  <div class="tile"><div class="k">Minutes</div><div class="v">1.4k</div>{bars([14,22,16,30,24,34,28,38])}</div>
  <div class="tile"><div class="k">Kcal</div><div class="v">16.3k</div>{spark([(0,30),(25,38),(50,18),(75,26),(100,8)])}</div>
 </div>
 <div class="card mt2"><div class="row sp"><span class="h3">Weekly activity</span><span class="xs">3 of 5 sessions</span></div>
  <div class="row sp mt2" style="align-items:flex-end;height:64px">{"".join(f'<div class="col" style="align-items:center;gap:5px"><i style="display:block;width:20px;height:{h}px;border-radius:7px;background:{"linear-gradient(180deg,#D4FF3D,#00D26A)" if h>8 else "rgba(255,255,255,.08)"};box-shadow:{"0 0 12px rgba(183,255,0,.6)" if h>8 else "none"}"></i><span class="xs">{d}</span></div>' for d,h in zip("MTWTFSS",[44,30,52,8,38,8,8]))}</div></div>
 <div class="card mt2 row g2" style="padding:12px 14px"><span class="ibtn" style="width:38px;height:38px">{I("moon","s")}</span><div class="grow"><div class="h3">Recovery</div><div class="xs mt1">Light mobility suggested after two training days</div></div>{I("arrow","s")}</div>
 </div>
</div>''', nav='home')

# 7 WORKOUT LIBRARY
def wrow(t, m, lvl, pro=False):
    return f'<div class="card row g2" style="padding:12px"><div class="thumb"><img src="../assets/illustrations/athletes-duo.svg" alt=""></div><div class="grow"><div class="h3">{t}</div><div class="xs mt1">{m}</div><div class="row g1 mt1"><span class="tag">{lvl}</span>{"<span class=\"tag pro\">PRO</span>" if pro else ""}</div></div><span class="ibtn">{I("play")}</span></div>'
page('07-workouts', 'workouts/workout-bg.svg', f'''
<div class="scr"><div class="row sp"><div class="h1">Workouts</div><span class="ibtn">{I("search")}</span></div>
 <div class="chips mt2"><span class="pill on">All</span><span class="pill">Cardio</span><span class="pill">Upper</span><span class="pill">Lower</span><span class="pill">Core</span></div>
 <div class="scroll"><div class="list mt2">{wrow("Shoulder Sculpt","16 min · Dumbbells","Beginner")}{wrow("Core Ignite","12 min · Mat","Beginner")}{wrow("Lower Body Power","28 min · Dumbbells","Intermediate",True)}{wrow("Full Body Burn","35 min · Bodyweight","Intermediate",True)}{wrow("Mobility Reset","10 min · None","Beginner")}</div></div></div>''', nav='workouts')

# 8 WORKOUT PLAYER
page('08-player', 'workouts/workout-bg.svg', f'''
<div class="scr" style="padding-top:60px"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><span class="sm">Exercise 3 of 8</span><span class="ibtn">{I("download")}</span></div>
 <div class="hero mt2" style="height:300px"><div class="tx"><span class="tag pro" style="background:var(--lime)">DEMO</span></div>{ATH}<span class="ibtn" style="position:absolute;left:50%;bottom:18px;transform:translateX(-50%);width:56px;height:56px;background:radial-gradient(circle at 35% 28%,#F2FFB0,#B7FF00 50%,#4f8c00);color:#0a1200;box-shadow:0 0 30px rgba(183,255,0,.8)">{I("play")}</span></div>
 <div class="h1 mt2" style="font-size:26px">Dumbbell Shoulder Press</div>
 <div class="row g1 mt1"><span class="tag">Shoulders</span><span class="tag">Dumbbells</span><span class="tag">Beginner</span></div>
 <div class="row sp mt3"><div class="col" style="align-items:center">{ring(62,112,11,"0:24","seconds")}</div><div class="card grow" style="margin-left:16px"><div class="xs">Reps</div><div class="h2">12 <span class="sm">of 12</span></div><div class="xs mt1">Next: Lateral raise</div></div></div>
 <div class="grow"></div>
 <div class="row g2" style="padding-bottom:36px"><span class="ibtn" style="width:56px;height:56px">{I("pause")}</span><a class="btn" href="#">Complete set</a></div>
</div>''')

# 9 ANALYTICS (left phone)
def chart():
    import math
    W, H = 330, 150
    def path(f, off): return ' '.join(f'{"M" if i==0 else "L"}{i*W/20:.1f},{H-(f(i)+off):.1f}' for i in range(21))
    a = lambda i: 55 + 30*math.sin(i/2.4) + 6*math.sin(i)
    b = lambda i: 40 + 24*math.sin(i/3.1+1.2)
    c = lambda i: 28 + 14*math.sin(i/1.9+2)
    grid = ''.join(f'<line x1="0" x2="{W}" y1="{y}" y2="{y}" stroke="rgba(255,255,255,.07)"/>' for y in range(0, 151, 30))
    return f'''<svg viewBox="0 0 {W} {H+20}" width="100%"><defs><linearGradient id="a1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7FF00" stop-opacity=".45"/><stop offset="1" stop-color="#B7FF00" stop-opacity="0"/></linearGradient><linearGradient id="a2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00D26A" stop-opacity=".4"/><stop offset="1" stop-color="#00D26A" stop-opacity="0"/></linearGradient></defs>{grid}
<path d="{path(a,0)} L{W},{H} L0,{H}Z" fill="url(#a1)"/><path d="{path(b,0)} L{W},{H} L0,{H}Z" fill="url(#a2)"/>
<path d="{path(a,0)}" stroke="#D4FF3D" stroke-width="2.4" fill="none" style="filter:drop-shadow(0 0 5px #B7FF00)"/><path d="{path(b,0)}" stroke="#00D26A" stroke-width="2" fill="none" style="filter:drop-shadow(0 0 4px #00D26A)"/><path d="{path(c,0)}" stroke="#F0BE57" stroke-width="1.6" fill="none"/>
<circle cx="{13*W/20}" cy="{H-a(13):.1f}" r="5.5" fill="#050805" stroke="#D4FF3D" stroke-width="2.5"/>
{''.join(f'<text x="{i*W/5:.0f}" y="{H+16}" fill="#70796A" font-size="9" font-family="Inter">{d}</text>' for i,d in enumerate(["Mon","Tue","Wed","Thu","Fri","Sat"]))}</svg>'''
page('09-analytics', 'analytics/analytics-bg.svg', f'''
<div class="scr"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><div class="h2">My Report</div><div class="row g1"><span class="ibtn">{I("bell")}</span><span class="ibtn">{I("gear")}</span></div></div>
 <div class="scroll"><div class="tiles mt2">
  <div class="tile"><div class="k">Workouts</div><div class="v">82</div>{spark([(0,34),(25,26),(50,30),(75,16),(100,8)])}</div>
  <div class="tile"><div class="k">Minutes</div><div class="v">1.4k</div>{bars([16,24,18,32,26,36,30,40])}</div>
  <div class="tile"><div class="k">Kcal</div><div class="v">16.3k</div>{spark([(0,30),(25,38),(50,16),(75,24),(100,6)])}</div></div>
 <div class="card mt2"><div class="row sp"><span class="h3">Statistics</span><span class="pill on">This week</span></div><div class="row g2 mt1"><span class="xs"><b style="color:#D4FF3D">&#9679;</b> Workouts</span><span class="xs"><b style="color:#00D26A">&#9679;</b> Minutes</span><span class="xs"><b style="color:#F0BE57">&#9679;</b> Kcal</span></div><div class="mt1">{chart()}</div></div>
 <div class="card mt2"><div class="row sp"><span class="h3">Weekly consistency</span><span class="pill">Last month</span></div><div class="row sp mt2">{ring(71,92,10,"71%","consistent")}<div class="col grow" style="margin-left:18px;gap:10px"><div><div class="row sp xs"><span>Cardio</span><span>3</span></div><div class="bar"><i style="width:60%"></i></div></div><div><div class="row sp xs"><span>Strength</span><span>4</span></div><div class="bar"><i style="width:80%"></i></div></div></div></div></div>
 </div></div>''', nav='progress')

# 10 AI COACH
page('10-ai-coach', 'ai/ai-coach-bg.svg', f'''
<div class="scr"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><div class="h2">AI Coach</div><span class="ibtn">{I("gear")}</span></div>
 <div class="col" style="align-items:center;margin-top:6px"><img class="pulse" src="../assets/illustrations/orb-ai.svg" alt="" style="width:170px"></div>
 <div class="scroll" style="padding-bottom:150px"><div class="col g2">
  <div class="bub ai">Hi Alex. I can explain exercises, help plan your week and adjust a session. What would you like?</div>
  <div class="bub me">Can you adjust today's workout? My knees feel tight.</div>
  <div class="bub ai">Happy to. I swapped jump squats for supported squats. If you feel pain, stop and speak to a qualified professional.</div></div>
  <div class="chips mt2"><span class="pill">Explain this exercise</span><span class="pill">Plan my week</span></div></div>
 <div class="field" style="position:absolute;left:20px;right:20px;bottom:110px">{I("mic")}<span class="grow">Ask your coach</span><span class="ibtn" style="width:36px;height:36px">{I("send","s")}</span></div>
</div>''', nav='coach')

# 11 NUTRITION
def ncard(ic, t, d): return f'<div class="card row g2" style="padding:14px"><span class="ibtn" style="width:46px;height:46px">{I(ic)}</span><div class="grow"><div class="h3">{t}</div><div class="xs mt1">{d}</div></div>{I("arrow","s")}</div>'
page('11-nutrition', 'dashboard/dashboard-bg.svg', f'''
<div class="scr"><div class="h1">Nutrition &amp; Wellness</div><div class="sm mt1">Education only. Not medical advice.</div>
 <div class="scroll"><div class="list mt2">{ncard("apple","Balanced plate","Food groups explained with Namibian staples such as mahangu and oshifima")}{ncard("drop","Hydration basics","Simple daily habits")}{ncard("moon","Sleep and recovery","Why rest days matter")}{ncard("flame","Healthy snacks","Everyday choices that fit a budget")}</div></div></div>''', nav='profile')

# 12 ACHIEVEMENTS
def ach(n, t, locked=False): return f'<div class="col" style="align-items:center;gap:6px"><img src="../assets/achievements/{"locked" if locked else n}.svg" style="width:96px;{"opacity:.55" if locked else ""}" alt=""><span class="xs" style="color:{"var(--tx3)" if locked else "var(--tx)"}">{t}</span></div>'
page('12-achievements', 'analytics/analytics-bg.svg', f'''
<div class="scr"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><div class="h2">Achievements</div><span style="width:40px"></span></div>
 <div class="card hot mt3 row g3"><div class="grow"><div class="xs">Consistency milestones</div><div class="h1">4 of 12</div><div class="sm mt1">Earned for steady habits, never for extreme exercise.</div></div>{ring(33,88,10,"33%","")}</div>
 <div class="scroll"><div class="mt3" style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px 6px">{ach("first-workout","First workout")}{ach("streak-7","7 day streak")}{ach("programme-done","Programme done")}{ach("consistency","Consistent")}{ach("early-bird","Early bird",True)}{ach("hydration","Hydration",True)}</div></div></div>''', nav='progress')

# 13 SUBSCRIPTION
def plan(t, p, d, hot=False): return f'<div class="card {"hot" if hot else ""} row sp" style="padding:16px"><div><div class="h3">{t}</div><div class="xs mt1">{d}</div></div><div style="text-align:right"><div class="h2 {"lime" if hot else ""}">{p}</div><div class="xs">NAD</div></div></div>'
page('13-subscription', 'splash/splash-bg.svg', f'''
<div class="scr" style="padding-top:60px"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><div class="h2">HomeGym Pro Premium</div><span style="width:40px"></span></div>
 <img src="../assets/illustrations/premium-promo.svg" alt="" style="width:100%;margin-top:16px;border-radius:30px;box-shadow:0 0 40px rgba(183,255,0,.25)">
 <div class="list mt3">{plan("Monthly","99","Cancel any time")}{plan("3 months","249","Save 16%")}{plan("Annual","799","Best value", True)}</div>
 <div class="grow"></div><div style="padding-bottom:34px"><a class="btn" href="#">{I("crown")} Continue</a><div class="disc mt2">Sample prices for design review. Real pricing is set in the admin portal.</div></div></div>''')

# 14 PROFILE + 15 SETTINGS
def srow(ic, t): return f'<div class="card row g2" style="padding:13px 14px"><span class="ibtn" style="width:36px;height:36px">{I(ic,"s")}</span><span class="grow h3" style="font-weight:600">{t}</span>{I("arrow","s")}</div>'
page('14-profile', 'dashboard/dashboard-bg.svg', f'''
<div class="scr"><div class="col" style="align-items:center;margin-top:10px"><div class="avatar" style="width:92px;height:92px;font-size:34px">A</div><div class="h1 mt2" style="font-size:24px">Alex</div><span class="tag mt1">FREE PLAN</span></div>
 <div class="card hot mt3 row sp"><div><div class="h3">Go Premium</div><div class="xs mt1">Advanced analytics and AI coaching</div></div><a class="btn sm" href="#">Upgrade</a></div>
 <div class="list mt3">{srow("workouts","My programme")}{srow("progress","Progress and history")}{srow("shield","Privacy and data")}{srow("gear","Settings")}</div></div>''', nav='profile')
page('15-settings', 'dashboard/dashboard-bg.svg', f'''
<div class="scr"><div class="row sp"><a class="ibtn" href="#">{I("back")}</a><div class="h2">Settings</div><span style="width:40px"></span></div>
 <div class="list mt3">{srow("bell","Notifications")}{srow("clock","Workout reminders")}{srow("download","Offline workouts")}{srow("shield","Privacy and consent")}{srow("lock","Change password")}<div class="card row g2" style="padding:13px 14px;border-color:rgba(239,119,119,.4)"><span class="grow h3" style="color:var(--bad);font-weight:600">Delete account</span></div></div></div>''', nav='profile')

# gallery
names = sorted(f[:-5] for f in os.listdir(OUT) if f[0].isdigit() and f.endswith('.html'))
cells = ''.join(f'<figure><div class="ph"><iframe src="screens/{n}.html" title="{n}" loading="lazy"></iframe></div><figcaption>{n[3:].replace("-"," ").title()}</figcaption></figure>' for n in names)
open(os.path.join(OUT, '..', 'index.html'), 'w').write(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HomeGym Pro Visual Design</title>
<style>body{{margin:0;background:#000 url(assets/backgrounds/dashboard/dashboard-bg.svg) center/cover fixed;color:#F5F7EF;font:14px Inter,system-ui,sans-serif;padding:32px 20px}}h1{{font-size:34px;font-weight:900;font-style:italic;letter-spacing:-1px;margin:0 0 6px}}h1 b{{color:#B7FF00}}p{{color:#A2A995;margin:0 0 28px}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:30px;max-width:1300px;margin:auto}}figure{{margin:0;text-align:center}}.ph{{width:234px;height:507px;margin:auto;border-radius:34px;border:2px solid #B7FF0066;box-shadow:0 0 36px #B7FF0030,0 20px 40px #000;overflow:hidden;background:#000}}iframe{{width:390px;height:844px;border:0;transform:scale(.6);transform-origin:0 0}}figcaption{{margin-top:12px;color:#A2A995;font-weight:600}}</style></head>
<body><div style="max-width:1300px;margin:0 auto 10px"><h1>HOMEGYM <b>PRO</b></h1><p>Visual design system and 15 screens. Sample content only, for design review.</p></div><div class="g">{cells}</div></body></html>''')
print('screens built:', len(names))
