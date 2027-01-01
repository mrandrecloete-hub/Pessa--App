/* ============================== LIVE SIGN UP PICTURE ==============================
   The owner's picture of 2027-01-01 (assets/hero.webp), with Pesa's own logo put on its screens (the one it arrived with was not Pesa's). He asked for its graphs to move like real ones and for
   the plant to sway in a breeze. A canvas over the picture draws only what moves: the bars are cut from his picture, the yellow line is
   drawn again through its own points, and the leaves (assets/hero-plant.webp) bend over a patched background (assets/hero-patch.webp).
   Moved by requestAnimationFrame, so it plays in the simple look. Still for reduced motion and in automated browsers (unless
   window.__regLiveForce is set). */
function regLiveOn(){
  if(window.__regLiveForce) return true;
  if(navigator.webdriver) return false;
  return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function regLiveStart(root){
  var img = root.querySelector('.reg-scene'); if(!img || !regLiveOn() || img.parentNode.getAttribute('data-live')) return;
  var W = 1235, H = 1274;
  // bars are corners: top left, top right, bottom right, bottom left, in the picture's own pixels
  var CHARTS = [{"bars":[[255,799,282,797.5,288.5,846,262,846],[302.5,786,328,785,338,844,312,844.5],[349,774.5,375,774,385.5,842,360,842.5],[397,774,423,773,433.5,840,408,840.7],[441,754.5,466,754.5,480,838,454.5,839],[484,735.5,510,735,527.5,837,501,838],[530,727.5,554.5,727,574,835,548,836]],"line":[[257.5,789],[312,773],[358,758.5],[406.7,761],[451,742],[495,725.5],[542,713.5]],"base":[[252.5,847],[585,835]]},{"bars":[[611.7,614.3,644.7,614.7,645,663.5,611.7,662.8],[669.3,595.3,704.7,596,704.7,665.8,669.3,665],[734,584.3,771,585.7,771,668,734,666.8],[803.7,586.3,842,587.3,842,670.3,803.7,669],[876.7,560.7,917,561.7,917,672.7,876.7,671.4],[953.3,537.3,995,538,995,675,953.3,674]],"line":[[618.7,599.7],[684.3,580.7],[752.3,564.3],[821,571.3],[896,543.3],[973.7,523.3],[1056.7,501.3]],"base":[[605,662.5],[1010,676]]}];
  var LAPTOP = [[73,830],[27,487],[31,474],[42,464],[55,460],[100,460],[300,475],[300,690],[225,690],[225,830]];   // stops short of the laptop's chart
  var PHONE = [[1001,720],[1022,536],[1027,519],[1038,509],[1055,505],[1200,505],[1200,720]];
  var stage = document.createElement('div'); stage.setAttribute('data-live', '1'); stage.style.cssText = 'position:relative;will-change:transform;';
  img.parentNode.insertBefore(stage, img); stage.appendChild(img);
  var cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
  stage.appendChild(cv);
  var g = cv.getContext('2d'), pic = new Image(), patch = new Image(), plant = new Image(), waiting = 3;
  function ready(){ if(!--waiting) requestAnimationFrame(frame); }
  pic.onload = patch.onload = plant.onload = ready; pic.src = 'assets/hero.webp'; patch.src = 'assets/hero-patch.webp'; plant.src = 'assets/hero-plant.webp';

  function path(p){ g.beginPath(); p.forEach(function(q, i){ g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); g.closePath(); }
  function over(p){ g.save(); path(p); g.clip(); g.drawImage(pic, 0, 0, W, H); g.restore(); }
  function breeze(ms){
    var gust = .75 + .45 * Math.sin(ms / 2300) + .2 * Math.sin(ms / 930), y;
    for(y = 0; y < plant.height; y += 3){
      var h = Math.max(0, Math.min(1, (630 - 200 - y) / 400)), bend = Math.pow(h, 1.3) * gust;
      var dx = bend * (11 * Math.sin(ms / 780 - y * .006) + 4 * Math.sin(ms / 260 + y * .045));
      g.drawImage(plant, 0, y, plant.width, 3, 0, 200 + y, plant.width + dx, 3);
    }
    over(LAPTOP);   // the laptop stands in front of the leaves
  }
  function scale(ms, n, c){
    var grow = 1 - Math.pow(1 - Math.max(0, Math.min(1, (ms - n * 110 - c * 250) / 1400)), 3);
    return grow * (1 + .09 * Math.sin(ms / 880 + n * .9 + c * 2) + .04 * Math.sin(ms / 390 + n * 2.1));
  }
  function chart(ms, c, i){
    var tall = [];
    c.bars.forEach(function(b, n){
      var s = scale(ms, n, i), m = (b[5] - b[7]) / (b[4] - b[6]), xs = [b[0], b[2], b[4], b[6]], ys = [b[1], b[3], b[5], b[7]];
      var x = Math.floor(Math.min.apply(0, xs)) - 1, y = Math.floor(Math.min.apply(0, ys)) - 1, w = Math.ceil(Math.max.apply(0, xs)) + 1 - x, h = Math.ceil(Math.max.apply(0, ys)) + 1 - y;
      tall[n] = (b[7] - b[1]) * (s - 1);
      g.save(); g.setTransform(1, m * (1 - s), 0, s, 0, (1 - s) * (b[7] - m * b[6]));   // the foot of the bar stays on the base line
      path([[b[0] - .7, b[1] - .7], [b[2] + .7, b[3] - .7], [b[4] + .7, b[5]], [b[6] - .7, b[7]]]); g.clip();
      g.drawImage(pic, x, y, w, h, x, y, w, h); g.restore();
    });
    var pts = c.line.map(function(p, n){
      var t = n < tall.length ? tall[n] : 10 * Math.sin(ms / 880 + n);   // the last point of the big screen has its bar behind the phone
      return [p[0], p[1] - t];
    });
    g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#FFD60A'; g.lineWidth = 3.6; g.shadowColor = 'rgba(255,214,10,.55)'; g.shadowBlur = 7;
    g.beginPath(); pts.forEach(function(p, n){ g[n ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.stroke();
    pts.forEach(function(p){ g.fillStyle = '#FFD60A'; g.beginPath(); g.arc(p[0], p[1], 5.8, 0, 7); g.fill(); g.fillStyle = '#FFF08A'; g.beginPath(); g.arc(p[0], p[1], 2.4, 0, 7); g.fill(); });
    g.restore();
  }
  function paint(ms){
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.drawImage(patch, 0, 0, W, H);
    breeze(ms);
    CHARTS.forEach(function(c, i){ chart(ms, c, i); });
    over(PHONE);   // the phone stands in front of the big screen
  }
  var aim = { x:0, y:0 }, now = { x:0, y:0 }, held = 0, last = 0, t0 = null, page = root.querySelector('.regpage') || stage;
  page.addEventListener('pointermove', function(e){
    var r = stage.getBoundingClientRect(); if(!r.width) return;
    aim.x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)); aim.y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)); held = Date.now();
  });
  function frame(ts){
    if(!document.body.contains(stage)) return;   // the page was drawn again or closed
    requestAnimationFrame(frame);
    if(document.hidden || ts - last < 33) return; last = ts;
    var r = stage.getBoundingClientRect(); if(r.bottom < 0 || r.top > window.innerHeight || !r.width) return;
    if(t0 === null) t0 = ts;
    var ms = ts - t0, idle = Date.now() - held > 2500, tx = idle ? Math.sin(ms / 2600) * .6 : aim.x, ty = idle ? Math.sin(ms / 3700) * .5 : aim.y;
    now.x += (tx - now.x) * .08; now.y += (ty - now.y) * .08;
    stage.style.transform = 'perspective(1100px) rotateY(' + (now.x * 4).toFixed(2) + 'deg) rotateX(' + (-now.y * 3).toFixed(2) + 'deg)';
    paint(ms);
  }
}
