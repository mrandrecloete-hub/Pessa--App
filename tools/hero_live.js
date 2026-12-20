/* ================================ LIVE ORYX (2026-12-20) ================================
 * The owner asked for the two oryx on the Today's sales card to be alive, "let them walk like we are watching live".
 * No free to use film of oryx in the Namib could be fetched here, so the card's own photo is brought to life: the oryx were cut
 * out of the photo (assets/hero-oryx1.webp, assets/hero-oryx2.webp), the dunes behind them filled in (assets/hero-plate.webp),
 * and a canvas draws them walking left across the dunes: each leg swings in a four beat walk, the body rises and falls with the
 * steps, a soft shadow walks under each one, and when one leaves the picture it comes back in from the right.
 * The canvas sits where the photo was (under the dark glow, so the figures stay readable) and draws at most 30 times a second,
 * only while the card is on screen and the app is in front. The still photo stays when the device asks for reduced motion,
 * when moving pictures are switched off in Text size and contrast (pesa_chart_motion), on weak devices unless switched on,
 * and in automated browsers unless window.__heroForce is set (the same rules as the live charts).
 */
var HL = { img:{}, ready:false, loading:false, t0:0, last:0, raf:0, cv:null, vis:true, io:null };
var HL_SRC = { plate:'assets/hero-plate.webp', o1:'assets/hero-oryx1.webp', o2:'assets/hero-oryx2.webp' };
var HL_W = 1125, HL_H = 647;
/* each animal: where it stands in the photo, where its legs start (sprite rows) and each leg's columns with its place in the walk */
var HL_ANIMALS = [
  { k:'o1', x:277, y:282, legTop:253, legLen:105, speed:1, legs:[[112, 160, 0.25], [229, 271, 0], [271, 314, 0.5]] },
  { k:'o2', x:587, y:345, legTop:173, legLen:75, speed:0.86, legs:[[68, 104, 0.25], [108, 150, 0.75], [193, 232, 0], [232, 276, 0.5]] }
];
var HL_CYCLE = 1.7;   // seconds for one full stride
function hlMotion(){
  try{ if(navigator.webdriver && !window.__heroForce) return false; }catch(e){}
  if(window.__heroForce) return true;
  try{ return typeof lcMotion === 'function' ? lcMotion() : !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; }
}
function hlLoad(){
  if(HL.loading) return; HL.loading = true;
  var left = 3;
  Object.keys(HL_SRC).forEach(function(k){
    var im = new Image(); im.decoding = 'async';
    im.onload = function(){ HL.img[k] = im; if(--left === 0) HL.ready = true; };
    im.onerror = function(){ HL.failed = true; };
    im.src = HL_SRC[k];
  });
}
function hlPos(a, t, visL, visR){
  /* body speed matches the legs: a planted foot moves back by twice its swing in half a stride */
  var w = HL.img[a.k].width, x = a.x - 0.8 * a.legLen / HL_CYCLE * a.speed * t, leftEnd = visL - w - 30, rightStart = visR + 30, L = rightStart - leftEnd;
  if(x < leftEnd) x = rightStart - ((leftEnd - x) % L);
  return x;
}
function hlDrawAnimal(ctx, a, t, visL, visR){
  var im = HL.img[a.k], w = im.width, h = im.height, ph = t * a.speed / HL_CYCLE;
  var x = hlPos(a, t, visL, visR), bob = -1.4 * Math.abs(Math.sin(Math.PI * 2 * ph)), y = a.y + bob;
  /* shadow on the ground */
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#1a0a00';
  ctx.beginPath(); ctx.ellipse(x + w * 0.5, a.y + h - 4, w * 0.36, 6 + a.legLen * 0.04, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  /* the body and anything above the legs */
  ctx.drawImage(im, 0, 0, w, a.legTop, x, y, w, a.legTop);
  /* below the belly: the parts that are not legs (the tail) stay as they are */
  var cuts = a.legs.map(function(l){ return [l[0], l[1]]; }).sort(function(p, q){ return p[0] - q[0]; }), cx = 0;
  cuts.concat([[w, w]]).forEach(function(c){ if(c[0] > cx) ctx.drawImage(im, cx, a.legTop, c[0] - cx, h - a.legTop, x + cx, y + a.legTop, c[0] - cx, h - a.legTop); cx = Math.max(cx, c[1]); });
  /* each leg swings from the hip: the foot goes forward and back, lifting a little on the way forward */
  a.legs.forEach(function(l){
    var s = Math.sin(Math.PI * 2 * (ph + l[2])), lift = Math.max(0, Math.cos(Math.PI * 2 * (ph + l[2]))) * 0.06;
    var k = 0.2 * s, lw = l[1] - l[0], lh = h - a.legTop;
    ctx.save();
    ctx.translate(x + l[0] + lw / 2, y + a.legTop);
    ctx.transform(1, 0, -k, 1 - lift, 0, 0);
    ctx.drawImage(im, l[0], a.legTop, lw, lh, -lw / 2, 0, lw, lh);
    ctx.restore();
  });
}
function hlFrame(ts){
  HL.raf = 0;
  var cv = HL.cv;
  if(!cv || !cv.isConnected || !HL.ready){ return; }
  if(!document.hidden && HL.vis && ts - HL.last >= 32){
    HL.last = ts; if(!HL.t0) HL.t0 = ts;
    var t = (ts - HL.t0) / 1000, ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = cv.clientWidth, ch = cv.clientHeight;
    if(cw && ch){
      if(cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)){ cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
      /* the same crop as the photo: cover, centred across, 80 percent down */
      var s = Math.max(cw / HL_W, ch / HL_H), ox = (cw - HL_W * s) / 2, oy = (ch - HL_H * s) * 0.8;
      ctx.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
      ctx.drawImage(HL.img.plate, 0, 0, HL_W, HL_H);
      var visL = -ox / s, visR = visL + cw / s;
      /* the farther oryx first, so the nearer one walks in front */
      hlDrawAnimal(ctx, HL_ANIMALS[1], t, visL, visR);
      hlDrawAnimal(ctx, HL_ANIMALS[0], t, visL, visR);
      cv.style.opacity = '1';
    }
  }
  HL.raf = requestAnimationFrame(hlFrame);
}
function hlEnsure(){
  try{
    var card = document.querySelector('.hero-card');
    /* the classic look (owner, 2026-12-20) shows the plain white card, so no walking oryx and no pictures loaded */
    if(!card || !hlMotion() || (typeof pesaClassic === 'function' && pesaClassic())){ if(HL.cv && !HL.cv.isConnected) HL.cv = null; return; }
    if(HL.failed) return;
    hlLoad();
    var cv = card.querySelector('canvas.hero-live');
    if(!cv){
      cv = document.createElement('canvas'); cv.className = 'hero-live'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;z-index:-2;pointer-events:none;opacity:0;filter:saturate(1.28) brightness(1.12) contrast(1.05);';
      card.insertBefore(cv, card.firstChild);
      if(HL.io){ try{ HL.io.disconnect(); }catch(e){} }
      try{ HL.io = new IntersectionObserver(function(es){ HL.vis = es.some(function(e){ return e.isIntersecting; }); if(HL.vis && !HL.raf) HL.raf = requestAnimationFrame(hlFrame); }); HL.io.observe(cv); }catch(e){ HL.vis = true; }
    }
    HL.cv = cv;
    if(!HL.raf && HL.ready) HL.raf = requestAnimationFrame(hlFrame);
  }catch(e){}
}
setInterval(hlEnsure, 1000);
document.addEventListener('visibilitychange', function(){ if(!document.hidden) hlEnsure(); });
