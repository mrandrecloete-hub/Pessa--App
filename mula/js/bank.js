// The bank details page. The account is NOT in this website: a customer asks, Mula Pride releases it on the licence admin page, and only this browser then gets it from the server.
(function(){
  'use strict';
  var SRV = window.BANK_SRV || 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/bank', KEY = 'mula_bank_v1', WA = '264836768512';
  var $ = function(i){ return document.getElementById(i); }, timer = 0;
  function get(){ try{ return JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){ return null; } }
  function put(o){ try{ if(o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); }catch(e){} }
  function call(a, b){ return fetch(SRV + '?a=' + a, { method:'POST', headers:{ 'content-type':'text/plain' }, body:JSON.stringify(b) }).then(function(r){ return r.json().then(function(j){ j.http = r.status; return j; }); }).catch(function(){ return { http:0 }; }); }
  function say(t){ $('bkErr').textContent = t || ''; }
  function view(v, t){ ['bkForm', 'bkWait', 'bkOpen'].forEach(function(i){ $(i).hidden = i !== v; }); if(v !== 'bkOpen') $('bkRows').textContent = ''; say(t); }
  function wait(r){
    $('bkId').textContent = r.id;
    $('bkWa').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hello Mula Pride, please send me your bank confirmation.\n\nBusiness: ' + r.business + '\nName: ' + r.person + '\nRequest: ' + r.id + '\n\nFor Mula Pride to decide: https://app.pesanamibia.com/tools/licence_admin.html#bank-' + r.id);
    view('bkWait');
  }
  function row(k, v){
    var d = document.createElement('div'), t = document.createElement('div'), s = document.createElement('small'), b = document.createElement('b'), c = document.createElement('button');
    d.className = 'bkrow'; s.textContent = k; b.textContent = v; c.type = 'button'; c.className = 'btn ghost sm'; c.textContent = 'Copy'; c.setAttribute('aria-label', 'Copy ' + k.toLowerCase());
    c.onclick = function(){ navigator.clipboard.writeText(v).then(function(){ c.textContent = 'Copied'; setTimeout(function(){ c.textContent = 'Copy'; }, 1500); }, function(){}); };
    t.appendChild(s); t.appendChild(b); d.appendChild(t); d.appendChild(c); $('bkRows').appendChild(d);
  }
  function check(byHand){
    clearTimeout(timer); var r = get(); if(!r) return view('bkForm');
    call('see', { id:r.id, secret:r.secret }).then(function(j){
      if(j.http === 200 && j.status === 'released' && j.details){
        view('bkOpen'); $('bkRows').textContent = '';
        [['Account name', 'accountName'], ['Bank', 'bankName'], ['Account number', 'accountNumber'], ['Branch code', 'branchCode'], ['Account type', 'accountType']].forEach(function(x){ if(j.details[x[1]]) row(x[0], j.details[x[1]]); });
        $('bkFor').textContent = 'Unlocked for ' + j.business + ' until ' + new Date(j.until).toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }) + '. Please do not share these details.';
        return;
      }
      if(j.http === 200 && j.status !== 'pending'){ put(null); return view('bkForm', j.status === 'refused' ? 'This request was not approved. Message us on WhatsApp if you think this is a mistake, or ask again.' : 'Your time to see the bank details is over. You can ask again.'); }
      if(j.http === 404){ put(null); return view('bkForm'); }
      wait(r); if(j.http !== 200) say('Could not reach the server. Check your internet connection and try again.'); else if(byHand) say('Not approved yet.');
      if(!document.hidden) timer = setTimeout(check, 15000);
    });
  }
  $('bkForm').addEventListener('submit', function(e){
    e.preventDefault(); var v = function(i){ return $(i).value.trim(); }, r = { business:v('bkFirm'), person:v('bkName'), phone:v('bkPhone'), email:v('bkMail') }, b = $('bkAsk');
    if(!r.business || !r.person) return say('Fill in your business name and your name.');
    if(!r.phone && !r.email) return say('Fill in a WhatsApp number or an email address.');
    var u = new Uint8Array(40), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; crypto.getRandomValues(u);
    r.id = Array.prototype.map.call(u.slice(0, 8), function(x){ return A.charAt(x % 32); }).join(''); r.secret = Array.prototype.map.call(u.slice(8), function(x){ return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    b.disabled = true; say('');
    call('ask', { id:r.id, secret:r.secret, app:'mula', business:r.business, person:r.person, phone:r.phone, email:r.email, ref:'' }).then(function(j){
      b.disabled = false;
      if(j.http !== 200) return say({ bad_email:'Check the email address.', bad_phone:'Check the phone number.', too_many:'Too many requests today. Please message us on WhatsApp.' }[j.error] || 'Could not reach the server. Check your internet connection and try again.');
      put({ id:r.id, secret:r.secret, business:r.business, person:r.person }); wait(get()); timer = setTimeout(check, 15000);
    });
  });
  $('bkCheck').onclick = function(){ check(true); };
  document.addEventListener('visibilitychange', function(){ if(!document.hidden && !$('bkWait').hidden) check(); });
  check();
})();
