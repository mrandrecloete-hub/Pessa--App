/* Mula Pride Technologies CC: small script. No tracking, no cookies, nothing is sent from this site. */
(function(){
  var SITE = { email:'mulapride@pesanamibia.com', wa:'264836768512', company:'Mula Pride Technologies CC' };   // change the contact email here, in one place
  // menu on small screens
  var b = document.querySelector('.burger'), n = document.querySelector('nav.nav');
  if(b && n){
    b.addEventListener('click', function(){ var o = n.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    n.addEventListener('click', function(e){ if(e.target.tagName === 'A'){ n.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
  }
  // things slide in as they are scrolled to
  var els = [].slice.call(document.querySelectorAll('.rv'));
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(list){ list.forEach(function(x){ if(x.isIntersecting){ x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold:.12 });
    els.forEach(function(e){ io.observe(e); });
  } else els.forEach(function(e){ e.classList.add('in'); });
  // numbers count up once
  [].slice.call(document.querySelectorAll('[data-count]')).forEach(function(e){
    var to = parseInt(e.getAttribute('data-count'), 10) || 0, done = false;
    function run(){ if(done) return; done = true; if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){ e.textContent = to; return; } var t0 = null; (function f(t){ if(!t0) t0 = t; var p = Math.min(1, (t - t0) / 1100); e.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if(p < 1) requestAnimationFrame(f); })(performance.now()); }
    if('IntersectionObserver' in window){ var o2 = new IntersectionObserver(function(l){ if(l[0].isIntersecting){ run(); o2.disconnect(); } }, { threshold:.5 }); o2.observe(e); } else run();
  });
  function copy(t, done){
    function old(){ var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(a); a.select(); var ok = false; try{ ok = document.execCommand('copy'); }catch(e){} a.remove(); done(ok); }
    try{ navigator.clipboard.writeText(t).then(function(){ done(true); }, old); }catch(e){ old(); }
  }
  // an email address only opens something when the device has an email app, so the address is copied as well and the visitor is told
  document.addEventListener('click', function(ev){
    var a = ev.target.closest && ev.target.closest('a[href^="mailto:"]'); if(!a || a.id === 'cfApp') return;
    copy(SITE.email, function(ok){
      var n = document.getElementById('mailNote'); if(!n){ n = document.createElement('div'); n.id = 'mailNote'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;z-index:99;max-width:420px;margin:0 auto;padding:12px 16px;border-radius:12px;background:#0b2a1f;color:#fff;border:1px solid #d9a441;font-size:15px;text-align:center'; document.body.appendChild(n); }
      n.textContent = ok ? 'Address copied: ' + SITE.email + '. If no email app opened, paste it in your email.' : 'Write to ' + SITE.email; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(function(){ n.hidden = true; }, 6000);
    });
  });
  // the contact form prepares the message for WhatsApp or for the visitor's own email, nothing is stored or sent from here
  var f = document.getElementById('contactForm');
  if(f){
    var v = function(i){ var el = document.getElementById(i); return el ? el.value.trim() : ''; };
    var message = function(){
      var ok = v('cfName') && v('cfMail') && v('cfMsg');
      document.getElementById('cfErr').textContent = ok ? '' : 'Please fill in your name, your email and a message.';
      return ok ? 'Name: ' + v('cfName') + '\nEmail: ' + v('cfMail') + (v('cfPhone') ? '\nPhone: ' + v('cfPhone') : '') + (v('cfFirm') ? '\nBusiness: ' + v('cfFirm') : '') + '\nTopic: ' + v('cfTopic') + '\n\n' + v('cfMsg') : '';
    };
    f.addEventListener('submit', function(ev){
      ev.preventDefault(); var m = message(); if(!m) return;
      var url = 'https://wa.me/' + SITE.wa + '?text=' + encodeURIComponent('Hello Mula Pride\n\n' + m), w = window.open(url, '_blank');
      if(w){ try{ w.opener = null; }catch(e){} } else window.location.href = url;
    });
    document.getElementById('cfByMail').addEventListener('click', function(){
      var m = message(), box = document.getElementById('cfOk'); if(!m){ box.hidden = true; return; }
      var su = encodeURIComponent(v('cfTopic') + ' enquiry from ' + v('cfName')), bo = encodeURIComponent(m);
      document.getElementById('cfGmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(SITE.email) + '&su=' + su + '&body=' + bo;
      document.getElementById('cfApp').href = 'mailto:' + SITE.email + '?subject=' + su + '&body=' + bo;
      box.hidden = false; try{ box.scrollIntoView({ block:'nearest', behavior:'smooth' }); }catch(e){}
    });
    document.getElementById('cfCopy').addEventListener('click', function(){ var m = message(), b = this; if(m) copy(m, function(ok){ b.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(function(){ b.textContent = 'Copy the message'; }, 2500); }); });
    f.addEventListener('input', function(){ document.getElementById('cfOk').hidden = true; });
  }
  // the helper on the home page: two choices give one answer and a message that is ready to send
  var pl = document.getElementById('plan');
  if(pl){
    var B = { shop:'a shop', lodge:'a lodge or hotel', food:'a restaurant or bar', other:'a business' }, J = { run:'run it better every day', web:'get a website', app:'build my own app', fix:'fix a problem' }, pick = { biz:'shop', job:'run' };
    var ROYAL = ['RoyalStay Hospitality', 'Bookings, front desk, tables, kitchen and invoices in one app that also works offline. You ask for access and we approve you.', 'See RoyalStay', 'https://mrandrecloete-hub.github.io/royalstay-website/', 'Please tell me about RoyalStay.'];
    var RUN = { shop:['Pesa Retail Namibia', 'Till, stock, credit, invoices and books in one app. It works offline. From N$300 a month, and you can try it for 14 days after we approve your request.', 'See Pesa', 'https://pesanamibia.com/site/', 'Please tell me about Pesa Retail.'], lodge:ROYAL, food:ROYAL, other:['A short review of your day', 'Tell us how the work runs today. We look for where time and money leak, and say honestly whether a ready app or a custom one fits.', 'How we advise', 'services.html#consultancy', 'Please help me find the right system.'] };
    var DEMO = { lodge:'demos/lodge.html', food:'demos/restaurant.html', other:'demos/builder.html' };
    var show = function(){
      var a = pick.job === 'run' ? RUN[pick.biz] : pick.job === 'web' ? ['A website made for you', 'Your story, your prices and a WhatsApp button, on a page that opens fast on a phone. Look at a sample first.', DEMO[pick.biz] ? 'Open a sample' : 'What you get', DEMO[pick.biz] || 'services.html#websites', 'Please send me the steps and a price.'] : pick.job === 'app' ? ['Your own app', 'We map how you work, show you sample screens before building, and make one app for phone, tablet and computer.', 'How we build apps', 'services.html#apps', 'I would like to talk about my idea.'] : ['Talk to a person first', 'Describe the problem in your own words. We answer in plain language, with a clear next step.', 'What support means', 'services.html#support', 'The problem is: '];
      var m = 'Hello Mula Pride. I run ' + B[pick.biz] + ' and I want to ' + J[pick.job] + '. ' + a[4], g = function(i){ return document.getElementById(i); };
      g('paT').textContent = a[0]; g('paD').textContent = a[1]; g('paL').textContent = a[2]; g('paL').href = a[3]; g('paM').textContent = m; g('paW').href = 'https://wa.me/' + SITE.wa + '?text=' + encodeURIComponent(m);
      ['paT', 'paD'].forEach(function(i){ var e = g(i); e.classList.remove('sw'); void e.offsetWidth; e.classList.add('sw'); });
    };
    pl.addEventListener('click', function(ev){ var b = ev.target.closest('.opts button'); if(!b) return; var o = b.parentNode; [].forEach.call(o.children, function(x){ x.setAttribute('aria-pressed', x === b); }); pick[o.getAttribute('data-q')] = b.getAttribute('data-v'); show(); });
    show();
  }
  // documents page: filter by group
  var df = document.getElementById('docFilter');
  if(df){ df.addEventListener('click', function(ev){ var a = ev.target.closest('a'); if(!a) return; ev.preventDefault(); var f = a.getAttribute('data-f'); [].forEach.call(df.querySelectorAll('a'), function(x){ x.classList.toggle('on', x === a); }); [].forEach.call(document.querySelectorAll('.doc'), function(d){ d.hidden = !!f && d.getAttribute('data-cat') !== f; }); }); }
  var y = document.getElementById('yr'); if(y) y.textContent = new Date().getFullYear();
})();
