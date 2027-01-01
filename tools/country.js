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
function coSet(code){
  if(!isOwner() || coHasRecords()) return false;
  var c = CO_LIST.filter(function(x){ return x[0] === code; })[0]; if(!c) return false;
  var patch = { country:code };
  if(c[3] !== null){
    var old = taxConfig();
    patch.vatRate = c[3];
    patch.taxConfig = { versions:[{ v:1, effective:'2000-01-01', vatRate:c[3], reason:c[1] + ' standard VAT rate', by:'', at:new Date().toISOString() }], vatRegistered:old.vatRegistered, registeredFrom:old.registeredFrom || '' };
    if(patch.taxConfig.vatRegistered === undefined) delete patch.taxConfig.vatRegistered;
  }
  btSave(patch);
  logAudit('update', 'tax', null, 'Country set to ' + c[1]);
  return true;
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
window.__co = { sym:coSym, set:coSet, open:openCountrySheet, money:fmtMoney, rate:function(){ return taxRateAt().rate; } };
