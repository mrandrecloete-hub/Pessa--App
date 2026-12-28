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
  // documents page: filter by group
  var df = document.getElementById('docFilter');
  if(df){ df.addEventListener('click', function(ev){ var a = ev.target.closest('a'); if(!a) return; ev.preventDefault(); var f = a.getAttribute('data-f'); [].forEach.call(df.querySelectorAll('a'), function(x){ x.classList.toggle('on', x === a); }); [].forEach.call(document.querySelectorAll('.doc'), function(d){ d.hidden = !!f && d.getAttribute('data-cat') !== f; }); }); }
  var y = document.getElementById('yr'); if(y) y.textContent = new Date().getFullYear();
})();
