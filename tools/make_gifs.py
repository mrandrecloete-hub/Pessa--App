#!/usr/bin/env python3
"""Draws Pesa's own animated GIFs (original artwork) into media/gifs/. Run: python3 tools/make_gifs.py"""
import os, math, random
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'media', 'gifs'); os.makedirs(OUT, exist_ok=True)
S, K, N = 240, 2, 12
BG=(6,41,31); BG2=(11,70,52); GOLD=(232,190,80); WHITE=(255,255,255); RED=(226,84,84); GREEN=(62,190,120)
def font(sz): return ImageFont.truetype(os.path.join(ROOT,'fonts','PlusJakartaSans-Bold.ttf'), sz*K)
def P(*a): return [v*K for v in a]
def poly(d, pts, c): d.polygon([(x*K,y*K) for x,y in pts], fill=c)
def line(d, pts, c, w): 
    d.line([(x*K,y*K) for x,y in pts], fill=c, width=w*K, joint='curve')
    for x,y in (pts[0], pts[-1]): d.ellipse(P(x-w/2,y-w/2,x+w/2,y+w/2), fill=c)
def circ(d,x,y,r,c): d.ellipse(P(x-r,y-r,x+r,y+r), fill=c)
def rr(d,x0,y0,x1,y1,r,c): d.rounded_rectangle(P(x0,y0,x1,y1), radius=r*K, fill=c)
def txt(d,x,y,s,sz,c): d.text((x*K,y*K), s, font=font(sz), fill=c, anchor='mm')
def star(d,x,y,r,c,rot=0):
    poly(d,[(x+(r if i%2==0 else r*.45)*math.sin(rot+i*math.pi/5), y-(r if i%2==0 else r*.45)*math.cos(rot+i*math.pi/5)) for i in range(10)],c)
def heart(d,x,y,r,c):
    pts=[]
    for i in range(60):
        a=i/60*2*math.pi
        pts.append((x+r/16*16*math.sin(a)**3, y-r/16*(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))))
    poly(d,pts,c)

# icons: t runs 0..1 and loops
def i_tick(d,t):
    r=52*(1+.07*math.sin(t*2*math.pi)); circ(d,120,92,r,GREEN)
    p=min(1,t*1.8); pts=[(94,94),(113,113),(148,74)]
    if p<.4: f=p/.4; line(d,[pts[0],(94+19*f,94+19*f)],WHITE,11)
    else: f=(p-.4)/.6; line(d,[pts[0],pts[1],(113+35*f,113-39*f)],WHITE,11)
def i_cross(d,t):
    x=120+6*math.sin(t*6*math.pi); circ(d,x,92,52,RED); line(d,[(x-20,72),(x+20,112)],WHITE,11); line(d,[(x+20,72),(x-20,112)],WHITE,11)
def i_heart(d,t): heart(d,120,88,50*(1+.14*max(0,math.sin(t*4*math.pi))),RED)
def i_star(d,t):
    star(d,120,92,56*(1+.08*math.sin(t*2*math.pi)),GOLD)
    for k,(x,y) in enumerate([(48,50),(196,62),(56,136),(188,130)]): star(d,x,y,12*abs(math.sin((t+k/4)*math.pi)),WHITE)
def i_coins(d,t):
    for k,x in enumerate([72,120,168]):
        u=(t+k/3)%1; y=40+100*u; w=26*max(.25,abs(math.cos(u*3*math.pi)))
        d.ellipse(P(x-w,y-26,x+w,y+26),fill=GOLD)
        if w>14: txt(d,x,y,'N$',17,BG)
def i_box(d,t):
    b=-14*abs(math.sin(t*2*math.pi))
    rr(d,74,70+b,166,142+b,8,(196,142,78)); rr(d,68,58+b,172,80+b,6,(218,164,96)); rr(d,110,58+b,130,142+b,2,GOLD)
def i_bag(d,t):
    a=8*math.sin(t*2*math.pi)
    d.arc(P(96+a/2,36,144+a/2,92),180,360,fill=WHITE,width=8*K); poly(d,[(80+a/3,66),(160+a/3,66),(174-a/3,146),(66-a/3,146)],GOLD); txt(d,120,108,'P',44,BG)
def i_truck(d,t):
    x=4*math.sin(t*2*math.pi); b=2*math.sin(t*8*math.pi)
    for k,y in enumerate([74,94,114]):
        u=(t*2+k/3)%1; line(d,[(50-30*u,y),(62-30*u,y)],WHITE,4)
    rr(d,66+x,58+b,146+x,122+b,8,GOLD); rr(d,150+x,78+b,192+x,122+b,10,GREEN); rr(d,162+x,86+b,184+x,102+b,3,WHITE)
    for wx in (92+x,168+x):
        circ(d,wx,128,17,(20,20,20)); circ(d,wx,128,7,WHITE); line(d,[(wx,128),(wx+12*math.cos(t*4*math.pi),128+12*math.sin(t*4*math.pi))],WHITE,3)
def i_bell(d,t):
    a=14*math.sin(t*4*math.pi)
    poly(d,[(120-14+a*.2,48),(120+14+a*.2,48),(120+40+a*.8,118),(120-40+a*.8,118)],GOLD); circ(d,120+a*.2,58,24,GOLD); rr(d,70+a,112,170+a,126,7,GOLD); circ(d,120+a*1.8,136,10,GOLD); circ(d,120,36,7,GOLD)
    for s in (-1,1): d.arc(P(120+s*66-18,62,120+s*66+18,108), 120 if s<0 else -60, 240 if s<0 else 60, fill=WHITE, width=5*K)
def i_clock(d,t):
    circ(d,120,92,56,GOLD); circ(d,120,92,47,WHITE); a=t*2*math.pi
    line(d,[(120,92),(120+36*math.sin(a),92-36*math.cos(a))],BG,6); line(d,[(120,92),(143,92)],BG,8); circ(d,120,92,6,RED)
def i_party(d,t):
    r=random.Random(7)
    for k in range(46):
        x=r.randint(20,220); y=(r.random()+t)%1*150+15; c=r.choice([GOLD,WHITE,RED,GREEN]); a=t*4*math.pi+k
        line(d,[(x-6*math.cos(a),y-6*math.sin(a)),(x+6*math.cos(a),y+6*math.sin(a))],c,5)
    star(d,120,92,34,GOLD,t*2*math.pi/5)
def i_gift(d,t):
    b=-10*abs(math.sin(t*2*math.pi))
    rr(d,76,80,164,146,6,RED); rr(d,68,66+b,172,86+b,5,RED); rr(d,111,66+b,129,146,1,GOLD)
    for s in (-1,1): d.ellipse(P(120+s*20-20,44+b,120+s*20+20,68+b),outline=GOLD,width=8*K)
def i_sale(d,t):
    r=66*(1+.08*math.sin(t*4*math.pi))
    poly(d,[(120+(r if i%2==0 else r*.82)*math.cos(i*math.pi/14+t*math.pi/7),92+(r if i%2==0 else r*.82)*math.sin(i*math.pi/14+t*math.pi/7)) for i in range(28)],RED); txt(d,120,92,'SALE',34,WHITE)
def i_open(d,t):
    sw=6*math.sin(t*2*math.pi)
    line(d,[(76+sw,78),(120,38),(164+sw,78)],WHITE,4); circ(d,120,38,6,GOLD); rr(d,56+sw,74,184+sw,134,12,GREEN); txt(d,120+sw,104,'OPEN',34,WHITE)
def i_closed(d,t):
    sw=6*math.sin(t*2*math.pi)
    line(d,[(76+sw,78),(120,38),(164+sw,78)],WHITE,4); circ(d,120,38,6,GOLD); rr(d,50+sw,74,190+sw,134,12,RED); txt(d,120+sw,104,'CLOSED',29,WHITE)
def face(d,t,mood):
    y=92+(-8*abs(math.sin(t*2*math.pi)) if mood!='sad' else 2*math.sin(t*2*math.pi)); circ(d,120,y,56,GOLD)
    if mood=='wink' and .35<t<.7: line(d,[(91,y-14),(109,y-14)],BG,6); circ(d,140,y-14,8,BG)
    else: circ(d,100,y-14,8,BG); circ(d,140,y-14,8,BG)
    if mood=='sad':
        d.arc(P(96,y+14,144,y+52),200,340,fill=BG,width=7*K); u=(t*2)%1; circ(d,96,y+2+34*u,6,(90,170,255))
    else: d.arc(P(88,y-24,152,y+32),25,155,fill=BG,width=7*K)
def i_happy(d,t): face(d,t,'happy')
def i_wink(d,t): face(d,t,'wink')
def i_sad(d,t): face(d,t,'sad')
def i_sun(d,t):
    for i in range(10):
        a=i*math.pi/5+t*math.pi/5; line(d,[(120+48*math.cos(a),92+48*math.sin(a)),(120+66*math.cos(a),92+66*math.sin(a))],GOLD,8)
    circ(d,120,92,36,GOLD)
def i_moon(d,t):
    circ(d,112,92,46,GOLD); circ(d,134,78,42,BG)
    for k,(x,y) in enumerate([(172,56),(190,110),(56,52),(160,136)]): star(d,x,y,6+6*abs(math.sin((t+k/4)*math.pi)),WHITE)
def i_dots(d,t):
    rr(d,56,58,184,122,26,WHITE); poly(d,[(84,118),(72,144),(108,120)],WHITE)
    for k in range(3): circ(d,90+30*k,90-9*max(0,math.sin((t-k*.16)*2*math.pi)),9,BG2)
def i_chart(d,t):
    g=min(1,t*1.6)
    for k,h in enumerate([34,56,78,100]): rr(d,62+32*k,142-h*(.25+.75*g),84+32*k,142,4,GOLD if k==3 else GREEN)
    line(d,[(62,92),(105,72),(138,66),(178,30)],WHITE,5); poly(d,[(188,22),(166,26),(182,42)],WHITE)
def i_call(d,t):
    a=.25*math.sin(t*8*math.pi); circ(d,120,92,54,GREEN)
    pts=[(-26,-18),(-12,-28),(-2,-10),(-9,-4),(4,9),(10,2),(28,12),(18,26),(-2,22),(-22,2)]
    poly(d,[(120+x*math.cos(a)-y*math.sin(a),92+x*math.sin(a)+y*math.cos(a)) for x,y in pts],WHITE)
def i_receipt(d,t):
    y=6*math.sin(t*2*math.pi); poly(d,[(80,34+y),(160,34+y),(160,146+y),(150,138+y),(140,146+y),(130,138+y),(120,146+y),(110,138+y),(100,146+y),(90,138+y),(80,146+y)],WHITE)
    for k in range(4): line(d,[(94,54+18*k+y),(94+52*min(1,max(0,t*5-k)),54+18*k+y)],BG2,5)
def i_warn(d,t):
    s=1+.09*abs(math.sin(t*2*math.pi)); poly(d,[(120,92-60*s),(120+66*s,92+50*s),(120-66*s,92+50*s)],GOLD); rr(d,113,66,127,108,6,BG); circ(d,120,126,8,BG)

def i_tree(d,t):
    for y,w in ((36,30),(64,44),(94,58)): poly(d,[(120,y),(120+w,y+44),(120-w,y+44)],GREEN)
    rr(d,111,138,129,156,2,(150,100,60)); star(d,120,34,14,GOLD,t*2*math.pi/5)
    for k,(x,y) in enumerate([(110,70),(134,96),(98,104),(122,122),(150,128),(90,130)]): circ(d,x,y,6,[RED,GOLD,WHITE][(k+int(t*6))%3])
def i_fireworks(d,t):
    for k,(x,y,c) in enumerate([(82,76,GOLD),(160,66,RED),(124,120,GREEN)]):
        u=(t+k/3)%1; r=8+40*u
        for j in range(12):
            a=j*math.pi/6; line(d,[(x+r*.55*math.cos(a),y+r*.55*math.sin(a)),(x+r*math.cos(a),y+r*math.sin(a))],c,max(2,int(6*(1-u))))
def i_cake(d,t):
    rr(d,64,96,176,146,8,(218,164,96)); rr(d,64,90,176,108,8,WHITE)
    for x in (90,120,150):
        rr(d,x-4,62,x+4,92,2,RED); h=16+5*math.sin(t*4*math.pi+x); d.ellipse(P(x-7,60-h,x+7,62),fill=GOLD)
def i_paid(d,t):
    r=56*(1+.06*math.sin(t*2*math.pi)); circ(d,120,92,r,GOLD); circ(d,120,92,r-8,BG); txt(d,120,92,'PAID',30,GOLD)
def i_door(d,t):
    rr(d,120,42,182,146,4,(196,142,78)); circ(d,132,96,5,GOLD)
    x=36+30*t; rr(d,x,88,x+40,128,6,GOLD); line(d,[(x+10,108),(x+30,108)],BG,6); line(d,[(x+22,98),(x+32,108),(x+22,118)],BG,6)
ITEMS=[('thank-you','Thank you',i_heart),('thanks-for-shopping','Thanks for shopping',i_bag),('welcome','Welcome',i_happy),('hello','Hello',i_wink),
('good-morning','Good morning',i_sun),('good-night','Good night',i_moon),('payment-received','Payment received',i_tick),('payment-due','Payment reminder',i_clock),
('paid','Paid in full',i_paid),('money-in','Money in',i_coins),('order-received','Order received',i_receipt),('order-ready','Order ready',i_bell),
('on-the-way','On the way',i_truck),('delivered','Delivered',i_door),('new-stock','New stock in',i_box),('low-stock','Low stock',i_warn),
('out-of-stock','Out of stock',i_cross),('sale','Sale on today',i_sale),('special','Special offer',i_gift),('we-are-open','We are open',i_open),
('we-are-closed','We are closed',i_closed),('yes','Yes, done',i_tick),('no','Sorry, no',i_cross),('sorry','So sorry',i_sad),
('well-done','Well done',i_star),('great-sales','Great sales',i_chart),('congratulations','Congratulations',i_party),('happy-birthday','Happy birthday',i_cake),
('merry-christmas','Merry Christmas',i_tree),('happy-new-year','Happy New Year',i_fireworks),('happy-weekend','Happy weekend',i_sun),('call-me','Call me',i_call),
('one-moment','One moment',i_dots),('on-it','I am on it',i_clock),('love-it','Love it',i_heart),('meeting','Meeting time',i_bell)]
total=0
for slug,cap,fn in ITEMS:
    frames=[]
    for f in range(N):
        im=Image.new('RGB',(S*K,S*K),BG); d=ImageDraw.Draw(im)
        rr(d,6,6,234,234,26,BG2); rr(d,10,10,230,230,22,BG)
        fn(d,f/N)
        sz=26
        while d.textlength(cap,font=font(sz))>204*K: sz-=1
        txt(d,120,192,cap,sz,WHITE); line(d,[(92,214),(148,214)],GOLD,3)
        frames.append(im.resize((S,S),Image.LANCZOS))
    strip=Image.new('RGB',(S*N,S))
    for f,im in enumerate(frames): strip.paste(im,(S*f,0))
    pal=strip.quantize(colors=64,method=Image.MEDIANCUT)
    q=[im.quantize(palette=pal,dither=Image.Dither.NONE) for im in frames]
    p=os.path.join(OUT,slug+'.gif'); q[0].save(p,save_all=True,append_images=q[1:],duration=100,loop=0,optimize=False,disposal=1)
    total+=os.path.getsize(p)
print(len(ITEMS),'gifs',total//1024,'KB; largest',max(os.path.getsize(os.path.join(OUT,i[0]+'.gif')) for i in ITEMS)//1024,'KB')
