/* ============================== LIVE SIGN UP PICTURE ==============================
   The owner asked (2027-01-01) for the sign up page to look alive, like 3D and HD. His own picture stays. On top of the three screens a
   sharp drawn Pesa screen fades in and out (figures are an example), and the whole picture leans in 3D, following the pointer.
   Moved by requestAnimationFrame, so it plays in the simple look. Still for reduced motion and in automated browsers (unless
   window.__regLiveForce is set). */
function regLiveOn(){
  if(window.__regLiveForce) return true;
  if(navigator.webdriver) return false;
  return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function regLiveStart(root){
  var img = root.querySelector('.reg-scene'); if(!img || !regLiveOn() || img.parentNode.getAttribute('data-live')) return;
  var W = 825, H = 633, NS = 'http://www.w3.org/2000/svg';
  var stage = document.createElement('div'); stage.setAttribute('data-live', '1');
  stage.style.cssText = 'position:relative;transform-style:preserve-3d;will-change:transform;';
  img.parentNode.insertBefore(stage, img); stage.appendChild(img);
  var box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none;';
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;';
  box.appendChild(svg); stage.appendChild(box);

  function R(x, y, w, h, r, fill, extra){ return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function T(x, y, s, fill, text, extra){ return '<text x="' + x + '" y="' + y + '" font-size="' + s + '" font-weight="700" fill="' + fill + '" font-family="inherit"' + (extra || '') + '>' + text + '</text>'; }
  var BG = '#05291E', CARD = '#0C4A35', MINT = '#7CF0C4', GOLD = '#F2C25A', INK = '#F4FFFA';
  // a wide screen (monitor and laptop): today's sales, live bars and a trend line
  function dash(w, h){
    var s = R(-20, -20, w + 60, h + 60, 0, BG) + T(16, 26, 15, INK, 'Pesa Retail') + T(w - 16, 26, 10, MINT, 'Example', ' text-anchor="end"');
    s += R(14, 38, w * .46, 58, 8, CARD) + T(24, 56, 10, MINT, 'Today’s sales') + T(22, 82, w < 300 ? 17 : 22, GOLD, 'N$ 0.00', ' data-k="total"');
    s += R(w * .52, 38, w * .48 - 14, 58, 8, CARD) + T(w * .52 + 10, 56, 10, MINT, 'Sales made') + T(w * .52 + 10, 84, 22, INK, '0', ' data-k="count"');
    s += R(14, 104, w - 28, h - 116, 8, CARD);
    var n = 9, gap = (w - 52) / n, base = h - 22, i;
    for(i = 0; i < n; i++) s += R(26 + i * gap, base, gap * .6, 0, 3, i % 3 === 2 ? GOLD : '#2BD4A0', ' data-bar="' + i + '"');
    s += '<polyline data-k="line" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round" points=""/><circle data-k="dot" r="4" fill="' + GOLD + '"/>';
    return s;
  }
  // the phone: items going into the cart, then paid
  function till(w, h){
    var s = R(-20, -20, w + 60, h + 60, 0, BG) + R(w * .3, 5, w * .4, 9, 4, '#000') + T(8, 30, 11, INK, 'Point of sale') + T(8, 43, 8, MINT, 'Example');
    [['Bread', '14.00'], ['Maize', '42.00'], ['Oil', '38.50']].forEach(function(it, i){
      s += '<g data-item="' + i + '" opacity="0">' + R(6, 50 + i * 30, w - 12, 25, 5, CARD) + T(11, 66 + i * 30, 10, INK, it[0]) + T(w - 11, 66 + i * 30, 10, GOLD, it[1], ' text-anchor="end"') + '</g>';
    });
    s += R(6, h - 62, w - 12, 24, 5, CARD) + T(12, h - 46, 8, MINT, 'Total') + T(w - 12, h - 46, 11, INK, 'N$ 0.00', ' text-anchor="end" data-k="sum"');
    s += R(6, h - 32, w - 12, 25, 8, '#2BD4A0', ' data-k="btn"') + T(w / 2, h - 15, 11, '#04251C', 'Pay', ' text-anchor="middle" data-k="pay"');
    return s;
  }
  // corners on the picture: top left, top right, bottom left, and the part of the screen that is not hidden by another device
  var SCREENS = [
    { w:414, h:222, tl:[310,193], tr:[723,147], bl:[307,414], clip:'310,193 723,147 720,332 675,332 668,345 651,413 409,415 393,302 307,302', draw:dash, at:0 },
    { w:256, h:188, tl:[133,314], tr:[387,312], bl:[156,513], clip:'133,314 387,312 414,499 156,513', draw:dash, at:1300 },
    { w:96, h:206, tl:[674,340], tr:[770,343], bl:[630,545], clip:'678,343 684,338 764,340 769,346 766,362 728,550 722,557 636,546 630,538', draw:till, at:2600 }
  ];
  var defs = '<defs>', body = '';
  SCREENS.forEach(function(c, i){
    var m = [(c.tr[0] - c.tl[0]) / c.w, (c.tr[1] - c.tl[1]) / c.w, (c.bl[0] - c.tl[0]) / c.h, (c.bl[1] - c.tl[1]) / c.h, c.tl[0], c.tl[1]];
    defs += '<clipPath id="rlc' + i + '"><polygon points="' + c.clip + '"/></clipPath>';
    body += '<g clip-path="url(#rlc' + i + ')"><g data-scr="' + i + '" opacity="0"><g transform="matrix(' + m.join(' ') + ')">' + c.draw(c.w, c.h) + '</g></g>' +
      '<rect data-glint="' + i + '" x="-200" y="0" width="70" height="' + H + '" fill="#fff" opacity=".09" transform="skewX(-18)"/></g>';
  });
  svg.innerHTML = defs + '</defs>' + body;

  function fit(){
    var w = img.offsetWidth, h = img.offsetHeight; if(!w || !h) return;
    var k = Math.max(w / W, h / H), cs = getComputedStyle(img);
    box.style.left = img.offsetLeft + 'px'; box.style.top = img.offsetTop + 'px'; box.style.width = w + 'px'; box.style.height = h + 'px';
    box.style.borderRadius = cs.borderRadius; box.style.maskImage = cs.maskImage; box.style.webkitMaskImage = cs.webkitMaskImage;
    svg.style.transform = 'translate(' + (w - W * k) * .5 + 'px,' + (h - H * k) * .72 + 'px) scale(' + k + ')';
  }
  var aim = { x:0, y:0 }, now = { x:0, y:0 }, held = 0, last = 0, t0 = null, sized = '';
  var page = root.querySelector('.regpage') || stage;
  page.addEventListener('pointermove', function(e){
    var r = stage.getBoundingClientRect(); if(!r.width) return;
    aim.x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)); aim.y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)); held = Date.now();
  });
  function money(v){ return 'N$ ' + v.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ' '); }
  // the owner asked (2027-01-01) that the graphs always move: on the two wide screens they stay on, only the phone takes turns with his logo
  function wave(ms, n){ return .58 + .24 * Math.sin(ms / 620 + n * .85) + .15 * Math.sin(ms / 370 + n * 1.9); }
  function paint(ms){
    SCREENS.forEach(function(c, i){
      var wide = c.draw === dash, g = svg.querySelector('[data-scr="' + i + '"]');
      // wide screens: his own screen for a moment, then the graphs stay. Phone: 11 seconds a turn
      var q = wide ? ms - 900 - i * 500 : ((ms - c.at) % 11000 + 11000) % 11000 - 3000;
      var a = wide ? Math.max(0, Math.min(1, q / 600)) : (ms < c.at || q < 0 ? 0 : Math.min(1, q / 600, Math.max(0, (8000 - q) / 600)));
      g.setAttribute('opacity', a.toFixed(2));
      svg.querySelector('[data-glint="' + i + '"]').setAttribute('x', Math.round(-200 + ((ms + c.at) % 6000) / 6000 * 2200));
      if(!a) return;
      var $ = function(k){ return g.querySelector('[data-k="' + k + '"]'); };
      if(wide){
        var ease = 1 - Math.pow(1 - Math.min(1, q / 2200), 3), sales = Math.floor(Math.max(0, q - 2200) / 1500);
        $('total').textContent = money(4860 * ease + sales * 85); $('count').textContent = String(Math.round(37 * ease) + sales);
        var room = c.h - 150, base = c.h - 22, gap = (c.w - 52) / 9, n;
        for(n = 0; n < 9; n++){
          var bh = Math.max(2, room * wave(ms + i * 900, n) * ease), bar = g.querySelector('[data-bar="' + n + '"]');
          bar.setAttribute('y', (base - bh).toFixed(1)); bar.setAttribute('height', bh.toFixed(1));
        }
        // the trend line runs from right to left like a live feed
        var pts = [], step = (c.w - 52) / 13, roll = (ms % 500) / 500, first = Math.floor(ms / 500), k;
        for(k = 0; k <= 14; k++){
          var at = first + k, v = .5 + .3 * Math.sin(at * .55) + .18 * Math.sin(at * 1.7 + i);
          pts.push([26 + (k - roll) * step, base - room * (.25 + v * .75) * ease - 8]);
        }
        // cut the two ends exactly at the edges of the card
        pts[0] = [26, pts[0][1] + (pts[1][1] - pts[0][1]) * roll];
        var end = [c.w - 26, pts[13][1] + (pts[14][1] - pts[13][1]) * roll]; pts[14] = end;
        $('line').setAttribute('points', pts.map(function(x){ return x[0].toFixed(1) + ',' + x[1].toFixed(1); }).join(' '));
        $('dot').setAttribute('cx', end[0].toFixed(1)); $('dot').setAttribute('cy', end[1].toFixed(1)); $('dot').setAttribute('r', (4 + 1.5 * Math.sin(ms / 160)).toFixed(1));
      } else {
        var sum = 0, prices = [14, 42, 38.5];
        prices.forEach(function(v, n){ var s = Math.min(1, Math.max(0, (q - 700 - n * 1100) / 300)); var it = g.querySelector('[data-item="' + n + '"]'); it.setAttribute('opacity', s); it.setAttribute('transform', 'translate(' + ((1 - s) * 30).toFixed(1) + ' 0)'); if(s) sum += v; });
        $('sum').textContent = money(sum); var paid = q > 4700; $('pay').textContent = paid ? 'Paid' : 'Pay'; $('btn').setAttribute('fill', paid ? GOLD : '#2BD4A0');
      }
    });
  }
  function frame(ts){
    if(!document.body.contains(stage)) return;   // the page was drawn again or closed
    requestAnimationFrame(frame);
    if(document.hidden || ts - last < 33) return; last = ts;
    var r = stage.getBoundingClientRect(); if(r.bottom < 0 || r.top > window.innerHeight || !r.width) return;
    if(t0 === null) t0 = ts;
    var ms = ts - t0, size = img.offsetWidth + 'x' + img.offsetHeight + '@' + img.offsetLeft + ',' + img.offsetTop;
    if(size !== sized){ sized = size; fit(); }
    var idle = Date.now() - held > 2500, tx = idle ? Math.sin(ms / 2600) * .6 : aim.x, ty = idle ? Math.sin(ms / 3700) * .5 : aim.y;
    now.x += (tx - now.x) * .08; now.y += (ty - now.y) * .08;
    stage.style.transform = 'perspective(900px) rotateY(' + (now.x * 7).toFixed(2) + 'deg) rotateX(' + (-now.y * 5).toFixed(2) + 'deg) translateY(' + (Math.sin(ms / 1500) * 3).toFixed(2) + 'px) scale(1.02)';
    paint(ms);
  }
  window.__regLive = { paint:paint };
  requestAnimationFrame(frame);
}
