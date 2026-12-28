/* Mula Pride Technologies CC: small script. No tracking, no cookies, nothing is sent from this site. */
(function(){
  var SITE = { email:'mulapride@pesanamibia.com', company:'Mula Pride Technologies CC' };   // change the contact email here, in one place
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
  // the contact form opens the visitor's own email app with the message ready, nothing is stored here
  var f = document.getElementById('contactForm');
  if(f){
    f.addEventListener('submit', function(ev){
      ev.preventDefault();
      var v = function(i){ var el = document.getElementById(i); return el ? el.value.trim() : ''; };
      if(!v('cfName') || !v('cfMail') || !v('cfMsg')){ document.getElementById('cfErr').textContent = 'Please fill in your name, your email and a message.'; return; }
      document.getElementById('cfErr').textContent = '';
      var body = 'Name: ' + v('cfName') + '\nEmail: ' + v('cfMail') + (v('cfPhone') ? '\nPhone: ' + v('cfPhone') : '') + (v('cfFirm') ? '\nBusiness: ' + v('cfFirm') : '') + '\nTopic: ' + v('cfTopic') + '\n\n' + v('cfMsg');
      window.location.href = 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(v('cfTopic') + ' enquiry from ' + v('cfName')) + '&body=' + encodeURIComponent(body);
      document.getElementById('cfOk').hidden = false;
    });
  }
  // documents page: filter by group
  var df = document.getElementById('docFilter');
  if(df){ df.addEventListener('click', function(ev){ var a = ev.target.closest('a'); if(!a) return; ev.preventDefault(); var f = a.getAttribute('data-f'); [].forEach.call(df.querySelectorAll('a'), function(x){ x.classList.toggle('on', x === a); }); [].forEach.call(document.querySelectorAll('.doc'), function(d){ d.hidden = !!f && d.getAttribute('data-cat') !== f; }); }); }
  var y = document.getElementById('yr'); if(y) y.textContent = new Date().getFullYear();
})();
