(function () {
  var $ = function (i) { return document.getElementById(i); }, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var APP = 'https://app.pesanamibia.com/royalstay/', WA = 'https://wa.me/264836768512?text=';
  function money(n) { return 'N$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function whole(n) { return 'N$' + n.toLocaleString('en-US'); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }

  /* menu on small screens */
  var menu = $('menu'), burger = document.querySelector('.burger');
  function setMenu(o) { menu.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });

  /* tabs with arrow keys */
  document.querySelectorAll('[role=tablist]').forEach(function (list) {
    var b = [].slice.call(list.querySelectorAll('[role=tab]'));
    function pick(t) { b.forEach(function (x) { var on = x === t, p = $(x.getAttribute('aria-controls')); x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; p.hidden = !on; p.classList.toggle('on', on); }); }
    b.forEach(function (t, i) { t.addEventListener('click', function () { pick(t); }); t.addEventListener('keydown', function (e) { var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: b.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); n = (n + b.length) % b.length; b[n].focus(); pick(b[n]); }); });
  });
  var ua = navigator.userAgent; $(/iPhone|iPad|iPod/.test(ua) ? 'd2t' : /Android/.test(ua) ? 'd1t' : 'd3t').click();

  /* the example front desk: five rooms, seven nights. Everything is made up and nothing is saved */
  var ROOMS = [['Room 101', 850], ['Room 102', 850], ['Room 201', 1400], ['Chalet Oryx', 1900], ['Chalet Kudu', 1900]], NEW = ['Maria Shikongo', 'Peter Brandt', 'Tangeni Iyambo', 'Clara Lopes'];
  var stays, seq, sel, auto = true, timers = [], N = 7;
  function seed() { seq = 0; stays = [{ id: 1, g: 'Anna Haufiku', r: 3, a: 0, n: 2, s: 'in', x: 0, p: 0 }, { id: 2, g: 'Thomas Becker', r: 4, a: 1, n: 3, s: 'res', x: 0, p: 0 }, { id: 3, g: 'Lucia Amakali', r: 2, a: 3, n: 2, s: 'res', x: 0, p: 0 }, { id: 4, g: 'Johan Kruger', r: 0, a: 4, n: 3, s: 'res', x: 0, p: 0 }]; sel = 1; }
  function by(id) { return stays.filter(function (s) { return s.id === id; })[0]; }
  function at(r, d) { return stays.filter(function (s) { return s.r === r && s.a <= d && d < s.a + s.n; })[0]; }
  function total(s) { return s.n * ROOMS[s.r][1] + s.x; }
  function say(t) { $('dSay').textContent = t; }
  function dayName(d) { var x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + d); return x.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + x.getDate(); }
  function draw(focus) {
    var g = $('dGrid'), r, d; g.textContent = '';
    g.append(el('span', 'dh', '')); for (d = 0; d < N; d++) g.append(el('span', 'dh' + (d ? '' : ' now'), dayName(d)));
    for (r = 0; r < ROOMS.length; r++) {
      g.append(el('span', 'dr', ROOMS[r][0]));
      for (d = 0; d < N;) {
        var s = at(r, d), b = el('button', s ? 'st ' + s.s + (s.id === sel ? ' sel' : '') : 'fr', s ? s.g : ''); b.type = 'button';
        if (s) { b.style.gridColumn = 'span ' + s.n; b.dataset.s = s.id; b.setAttribute('aria-label', s.g + ', ' + ROOMS[r][0] + ', ' + s.n + (s.n > 1 ? ' nights' : ' night') + (s.s === 'in' ? ', checked in' : s.s === 'out' ? ', checked out' : ', reserved')); d += s.n; }
        else { b.dataset.r = r; b.dataset.d = d; b.setAttribute('aria-label', 'Book ' + ROOMS[r][0] + ' for ' + dayName(d)); d++; }
        g.append(b);
      }
    }
    var tonight = ROOMS.filter(function (_, i) { return at(i, 0) && at(i, 0).s !== 'out'; }).length, sum = stays.reduce(function (t, s) { return t + total(s); }, 0);
    $('dOcc').textContent = tonight + ' of ' + ROOMS.length + ' rooms'; $('dSum').textContent = money(sum); $('dRing').style.setProperty('--p', tonight / ROOMS.length * 100 + '%');
    var s0 = by(sel), B = $('dBill'); B.textContent = '';
    if (s0) {
      B.append(el('b', '', s0.g), el('small', '', ROOMS[s0.r][0] + ', ' + (s0.s === 'in' ? 'checked in' : s0.s === 'out' ? 'checked out' : 'reserved')));
      [[s0.n + (s0.n > 1 ? ' nights' : ' night'), s0.n * ROOMS[s0.r][1]], ['Dinner and drinks', s0.x], ['Paid', -s0.p]].forEach(function (l) { if (!l[1]) return; var w = el('div'); w.append(el('span', '', l[0]), el('span', '', l[1] < 0 ? '- ' + money(-l[1]) : money(l[1]))); B.append(w); });
      var t = el('div', 'tt'); t.append(el('span', '', 'To collect'), el('span', '', money(total(s0) - s0.p))); B.append(t);
    }
    $('dIn').disabled = !s0 || s0.s !== 'res' || s0.a !== 0; $('dEat').disabled = !s0 || s0.s !== 'in'; $('dPay').disabled = !s0 || s0.s !== 'in' || total(s0) === s0.p;
    if (focus) { var f = g.querySelector('[data-s="' + focus + '"]'); if (f) f.focus(); }
  }
  function book(r, d) {
    var last = by(sel), own = last && last.fresh && last.s === 'res' && last.r === r && last.a + last.n === d;
    if (own) { last.n++; draw(auto ? 0 : last.id); return say(last.g + ' now stays ' + last.n + ' nights. The price changed by itself.'); }
    if (at(r, d)) return;
    var s = { id: 10 + (++seq), g: NEW[(seq - 1) % NEW.length], r: r, a: d, n: 1, s: 'res', x: 0, p: 0, fresh: true }; stays.push(s); sel = s.id; draw(auto ? 0 : s.id);
    say(s.g + ' is booked in ' + ROOMS[r][0] + '. ' + (d ? 'Tap the next night to stay longer.' : 'Press Check in when the guest arrives.'));
  }
  function checkIn() { var s = by(sel); if (!s) return; s.s = 'in'; draw(); say(s.g + ' is checked in. Everything the guest orders can go on this bill.'); }
  function eat() { var s = by(sel); if (!s) return; s.x += 460; draw(); say('Dinner is on the room bill. The kitchen has the order and the stock went down.'); }
  function pay() { var s = by(sel); if (!s) return; s.p = total(s); draw(); say('Paid in full. The invoice is ready to print, email or send on WhatsApp.'); }
  function stop() { auto = false; timers.forEach(clearTimeout); timers = []; }
  $('dGrid').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; stop(); if (b.dataset.s) { sel = Number(b.dataset.s); draw(sel); return say(by(sel).g + ', ' + ROOMS[by(sel).r][0] + '. The bill is below.'); } book(Number(b.dataset.r), Number(b.dataset.d)); });
  $('dIn').addEventListener('click', function () { stop(); checkIn(); }); $('dEat').addEventListener('click', function () { stop(); eat(); }); $('dPay').addEventListener('click', function () { stop(); pay(); });
  $('dNew').addEventListener('click', function () { stop(); seed(); draw(); say('Your turn. Tap an open night to book it.'); });
  seed(); draw();
  if (!still) [[1800, function () { book(1, 0); }], [3300, function () { book(1, 1); }], [5200, checkIn], [7200, eat], [9400, pay], [13500, function () { say('Your turn. Tap an open night to book it.'); auto = false; }]].forEach(function (s) { timers.push(setTimeout(s[1], s[0])); });

  /* Blaze: real sentences he understands, with the kind of answer he gives. An example, not a live connection */
  var B = [
    ['Book Room 102 for Maria tomorrow for 2 nights', ['Book Room 102 for Maria, 2 nights?', '2 adults. Price: N$1,700.00.'], 'Done. Room 102 is booked for Maria.'],
    ['Check the whole lodge', ['My agents checked every page. This needs you:', '1 room is not ready for a guest who arrives today', '1 guest on the waiting list can have a room now', '1 repair is urgent'], ''],
    ['Share the rooms', ['Share 5 rooms between Selma and Petrus?', 'The room a guest arrives for today is cleaned first.'], 'Done. Both of them have their rooms on their own page.'],
    ['Add dinner 460 to Chalet Oryx', ['Add dinner, N$460.00, to the bill of Anna Haufiku in Chalet Oryx?'], 'Done. It is on the room bill.']
  ], run = 0;
  function bz(i) {
    var id = ++run, L = $('bLog'), x = B[i]; L.textContent = ''; [].forEach.call($('bPick').children, function (b, k) { b.setAttribute('aria-pressed', k === i); });
    L.append(el('div', 'bub me', x[0])); var wait = el('div', 'bub ai dots'); wait.innerHTML = '<i></i><i></i><i></i>'; L.append(wait);
    setTimeout(function () {
      if (id !== run) return; wait.remove(); var a = el('div', 'bub ai'); x[1].forEach(function (l, k) { a.append(el(k ? 'span' : 'b', '', l)); });
      if (x[2]) { var c = el('button', 'btn btn-gold sm', 'Confirm'); c.type = 'button'; c.addEventListener('click', function () { c.remove(); L.append(el('div', 'bub ai ok', x[2])); }); a.append(c); }
      L.append(a);
    }, still ? 0 : 800);
  }
  B.forEach(function (x, i) { var b = el('button', '', x[0]); b.type = 'button'; b.addEventListener('click', function () { bz(i); }); $('bPick').append(b); }); bz(0);

  /* price finder. The prices are the ones in the app */
  var PL = { lite: ['RoyalStay Lite', 500, 'Rooms, bookings and the guest bill, for up to 5 rooms.', 'Up to 5 rooms', '2 staff logins'], starter: ['RoyalStay Starter', 950, 'For a guest house with 6 to 10 rooms.', '6 to 10 rooms', '5 staff logins'], standard: ['RoyalStay Standard', 1650, 'For a lodge with a restaurant, up to 30 rooms.', '11 to 30 rooms, restaurant included', '15 staff logins'], premium: ['RoyalStay Premium', 2500, 'For a large lodge, or one with several departments.', 'Any number of rooms, every department', 'Unlimited staff logins'] };
  var S = { rooms: 8, run: 0, yr: false };
  function price() {
    var k = S.run === 2 || S.rooms > 30 ? 'premium' : S.run === 1 || S.rooms > 10 ? 'standard' : S.rooms > 5 ? 'starter' : 'lite', p = PL[k], m = p[1], once = k === 'lite' ? 1000 : 2500;
    $('pn').textContent = p[0]; $('pw').textContent = p[2]; $('pp').textContent = whole(S.yr ? m * 10 : m); $('pu').textContent = S.yr ? ' a year for the app' : ' a month for the app';
    $('ps').textContent = S.yr ? 'You save ' + whole(m * 2) + ' a year.' : 'Pay by the year and save ' + whole(m * 2) + '.'; $('pl').textContent = p[3]; $('pt').textContent = p[4]; $('po').textContent = 'Setup and training ' + whole(once) + ' once';
  }
  $('rooms').addEventListener('input', function () { S.rooms = Number(this.value); $('rn').textContent = S.rooms > 40 ? 'More than 40' : S.rooms; price(); });
  [['srun', 'run'], ['sw', 'yr']].forEach(function (g) { var b = [].slice.call($(g[0]).children); b.forEach(function (x, i) { x.addEventListener('click', function () { S[g[1]] = g[1] === 'yr' ? !!i : i; b.forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); price(); }); }); });
  price();

  /* questions: answered from the list on this page only */
  var QA = [].map.call(document.querySelectorAll('.faq details'), function (d) { return [d.querySelector('summary').textContent, d.querySelector('p').textContent, d.dataset.k || '']; });
  var stopw = ' a an the is are do does i my me you your to of in on for it with and or can will what how when who which if royalstay have has get use need want be this that there at from ';
  function words(s) { return s.toLowerCase().replace(/[^a-z0-9$ ]/g, ' ').split(/\s+/).filter(function (w) { return w && stopw.indexOf(' ' + w + ' ') < 0; }); }
  function same(a, b) { return a === b || (a.length > 3 && b.length > 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)); }
  function answer(q) { var w = words(q), best = null, top = 0; QA.forEach(function (x) { var k = words(x[2]), h = words(x[0]), s = 0; w.forEach(function (a) { if (k.some(function (b) { return same(a, b); })) s += 2; if (h.some(function (b) { return same(a, b); })) s += 1; }); if (s > top) { top = s; best = x; } }); return top >= 2 ? best : null; }
  function bub(c, t) { var d = el('div', 'bub ' + c, t); $('log').append(d); $('log').scrollTop = $('log').scrollHeight; return d; }
  function ask(q) { q = q.trim(); if (!q) return; bub('me', q); setTimeout(function () { var a = answer(q); if (a) return bub('ai', a[1]); var d = bub('ai', 'That answer is not on this page. A person can help you.'), l = el('a', '', 'Send this question on WhatsApp'); l.href = WA + encodeURIComponent('Hello, a question about RoyalStay: ' + q); l.target = '_blank'; l.rel = 'noopener'; d.append(document.createElement('br'), l); $('log').scrollTop = $('log').scrollHeight; }, still ? 0 : 350); }
  $('askf').addEventListener('submit', function (e) { e.preventDefault(); ask($('askq').value); $('askq').value = ''; });
  $('qs').addEventListener('click', function (e) { if (e.target.tagName === 'BUTTON') ask(e.target.textContent); });

  /* sections come up softly as they are reached */
  if (!still && 'IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .08 }); document.querySelectorAll('.rv').forEach(function (e) { io.observe(e); }); }
  else document.querySelectorAll('.rv').forEach(function (e) { e.classList.add('in'); });
  window.__site = { answer: function (q) { var a = answer(q); return a && a[0]; }, app: APP };
})();
