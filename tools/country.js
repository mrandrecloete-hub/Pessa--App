/* Country of the shop (owner, 2027-01-01: Pesa for all SADC countries). Namibia is the default and nothing changes for it.
   Rates are the standard rates found on 2027-01-01 and must be confirmed with each tax authority. Comoros has no rate set.
   A country can only be changed while the shop has no sales or invoices, so saved money is never relabelled. */
var CO_LIST = [
  ['NA','Namibia','N$',15],['AO','Angola','Kz',14],['BW','Botswana','P',14],['KM','Comoros','CF',null],
  ['CD','DR Congo','FC',16],['SZ','Eswatini','E',15],['LS','Lesotho','M',15],['MG','Madagascar','Ar',20],
  ['MW','Malawi','MK',17.5],['MU','Mauritius','Rs',15],['MZ','Mozambique','MT',16],['SC','Seychelles','SR',15],
  ['ZA','South Africa','R',15],['TZ','Tanzania','TSh',18],['ZM','Zambia','K',16],['ZW','Zimbabwe (ZiG)','ZiG',15.5],
  ['ZWU','Zimbabwe (US dollar)','US$',15.5]
];
function coGet(){
  var k = 'NA'; try{ k = (State.settings && State.settings.country) || 'NA'; }catch(e){}
  for(var i = 0; i < CO_LIST.length; i++) if(CO_LIST[i][0] === k) return CO_LIST[i];
  return CO_LIST[0];
}
function coSym(){ return coGet()[2]; }
/* Screens written with N$ and NamRA are shown in the shop's own words. Typed values are never touched. */
function coText(s){ return s.split('N$').join(coSym()).replace(/(\bthe )?\bNamRA\b/gi, 'the tax authority'); }
function coPaint(root){
  if(coGet()[0] === 'NA' || !root) return;
  var fix = function(t){ var p = t.parentNode; if(p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; var v = t.nodeValue; if(v.indexOf('N$') < 0 && v.indexOf('NamRA') < 0) return; var n = coText(v); if(n !== v) t.nodeValue = n; };
  if(root.nodeType === 3){ fix(root); return; }
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t; while((t = w.nextNode())) fix(t);
  if(root.querySelectorAll) root.querySelectorAll('[placeholder*="N$"]').forEach(function(e){ e.setAttribute('placeholder', coText(e.getAttribute('placeholder'))); });
}
try{ new MutationObserver(function(list){
  if(coGet()[0] === 'NA') return;
  list.forEach(function(m){ if(m.type === 'characterData') coPaint(m.target); else m.addedNodes.forEach(coPaint); });
}).observe(document.body, { childList:true, subtree:true, characterData:true }); }catch(e){}
function coHasRecords(){ return !!((State.sales || []).length || (State.invoices || []).length); }
function coPatch(code){
  var c = CO_LIST.filter(function(x){ return x[0] === code; })[0]; if(!c) return null;
  var patch = { country:code };
  if(c[3] !== null){
    var old = taxConfig();
    patch.vatRate = c[3];
    patch.taxConfig = { versions:[{ v:1, effective:'2000-01-01', vatRate:c[3], reason:c[1] + ' standard VAT rate', by:'', at:new Date().toISOString() }], registeredFrom:old.registeredFrom || '' };
    if(old.vatRegistered !== undefined) patch.taxConfig.vatRegistered = old.vatRegistered;
  }
  return patch;
}
function coSet(code){
  if(!isOwner() || coHasRecords()) return false;
  var patch = coPatch(code); if(!patch) return false;
  btSave(patch);
  logAudit('update', 'tax', null, 'Country set to ' + coGet()[1]);
  return true;
}
/* The country and language boxes on the sign up page. The choice is kept for this visit, so changing the language does not lose it. */
var CO_NEW = 'pesa_new_country', _coNew = 'NA';
try{ _coNew = localStorage.getItem(CO_NEW) || 'NA'; var _coL = localStorage.getItem('pesa_new_lang_kept'); if(_coL && !sessionStorage.getItem('pesa_new_lang')) sessionStorage.setItem('pesa_new_lang', JSON.stringify({ ws:WS.id, v:_coL })); }catch(e){}
function coOptions(sel){ return CO_LIST.map(function(c){ return '<option value="' + c[0] + '"' + (c[0] === sel ? ' selected' : '') + '>' + esc(c[1]) + ', ' + esc(c[2]) + '</option>'; }).join(''); }
function coNewName(){ var c = CO_LIST.filter(function(x){ return x[0] === _coNew; })[0]; return c ? c[1] : 'Namibia'; }
function coSignupHtml(){
  var now = currentLangCode();
  return '<div class="field"><label for="rcCountry">' + tr('Country') + '</label><select id="rcCountry">' + coOptions(_coNew) + '</select></div>' +
    '<div class="field"><label for="rcLang">' + tr('Language') + '</label><select id="rcLang">' + Object.keys(LANGS).map(function(k){ return '<option value="' + k + '"' + (k === now ? ' selected' : '') + '>' + esc(LANGS[k].native) + '</option>'; }).join('') + '</select></div>';
}
function coSignupWire(root){
  var co = root.querySelector('#rcCountry'), lg = root.querySelector('#rcLang');
  if(co) co.addEventListener('change', function(){ _coNew = co.value; try{ localStorage.setItem(CO_NEW, _coNew); }catch(e){} });
  if(lg) lg.addEventListener('change', function(){
    var ids = ['rcCompanyName','rcOwnerPassword','rcOwnerPassword2','accBiz','accName','accPhone','accMail'], kept = {};
    var agreed = !!(document.getElementById('accAgree') || {}).checked;
    ids.forEach(function(id){ var e = document.getElementById(id); if(e) kept[id] = e.value; });
    try{ sessionStorage.setItem('pesa_new_lang', JSON.stringify({ ws:WS.id, v:lg.value })); localStorage.setItem('pesa_new_lang_kept', lg.value); }catch(e){}
    var draw = function(){ showAuthScreen('register'); ids.forEach(function(id){ var e = document.getElementById(id); if(e && kept[id]) e.value = kept[id]; }); var a = document.getElementById('accAgree'); if(a) a.checked = agreed; };
    draw();
    if(lg.value !== 'en') setTimeout(draw, 700);   /* the word list of some languages loads after it is first asked for */
  });
}
function openCountrySheet(){
  if(!isOwner()) return;
  var now = coGet()[0], locked = coHasRecords();
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Country') + '</h2></div>' +
    '<div class="field"><label>' + tr('Where is this shop?') + '</label><select id="coSel"' + (locked ? ' disabled' : '') + '>' +
    CO_LIST.map(function(c){ return '<option value="' + c[0] + '"' + (c[0] === now ? ' selected' : '') + '>' + esc(c[1]) + ', ' + esc(c[2]) + (c[3] === null ? ', set VAT yourself' : ', VAT ' + c[3] + '%') + '</option>'; }).join('') + '</select></div>' +
    '<div class="banner" style="display:block;">' + (locked ? tr('This shop already has sales or invoices, so its country stays as it is.') : tr('Choose before your first sale. Confirm the VAT rate and tax rules with the tax authority of your country.')) + '</div>' +
    (locked ? '' : '<button class="btn btn-primary" id="coSave" style="width:100%;">' + tr('Save') + '</button>'));
  var b = ov.querySelector('#coSave');
  if(b) b.addEventListener('click', function(){
    var code = ov.querySelector('#coSel').value, was = coGet()[0];
    if(!coSet(code)) return;
    closeModal(); toast(tr('Country saved'));
    if(was !== 'NA') setTimeout(function(){ location.reload(); }, 900); else { render(); coPaint(document.body); }
  });
}
window.__co = { patch:coPatch, sym:coSym, set:coSet, open:openCountrySheet, money:fmtMoney, rate:function(){ return taxRateAt().rate; } };
