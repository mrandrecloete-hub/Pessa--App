/* ============================== PESA: THE OWNER TEACHES BLAZE ==============================
 * Owner, 2026-12-29: "Teach Pesa Blaze too" and "only teach the words applicable to pesa blaze". Shop words only, no lodge words.
 *   tcPlain  turns everyday shop sentences ("we are out of bread", "Petrus gave me 100 cash") into the jobs Blaze already knows.
 *   tcTeach  the owner or a manager teaches him an answer, or that a sentence means another one. It is kept with his other memory of this shop
 *            (settings.blazeMem.taught), so it follows this shop to its own devices and never reaches another shop or RoyalStay.
 * Whatever saves still shows Confirm, also when it came from a taught sentence. Runs in front of doFirst, so on his page, in his bar and in the chat.
 * Spec: tests/specs/teach_t.js */
function tcKey(s){ return String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/^(?:(?:hey|hi|hallo|please|asseblief|blaze)[\s,:]+)+/, '').replace(/[?!.,"\u201c\u201d]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function tcList(){ var l = dlMem().taught; return Array.isArray(l) ? l : []; }
function tcSecret(s){ return /\b(?:password|passwort|wagwoord|pin|pin code|passphrase|api key|secret key|recovery key|cvv|card number|kaartnommer|kartennummer)\b/i.test(s) && !/\b(?:wi ?-?fi|wlan|internet|gate|hek|tor)\b/i.test(s) || /(?:\d[ -]?){13,19}/.test(s); }
function tcNo(){ return { text:tr('I do not keep passwords, PINs or card numbers. Nothing was saved.') }; }
function tcSave(q, o){ var k = tcKey(q), m = dlMem(); m.taught = tcList().filter(function(x){ return tcKey(x.q) !== k; }).concat([Object.assign({ q:q.slice(0, 160), at:new Date().toISOString() }, o)]).slice(-200); m.unknown = m.unknown.filter(function(u){ return tcKey(u.q) !== k; }); dlSave(m); bdDone('taught: ' + q.slice(0, 80), 'settings', 'blaze'); return tr('Thank you, I will remember it. It works on all devices of this shop.'); }
var _tcDepth = 0, _tcLook = false;
/* what would he say to this sentence? Looking never leaves an open question behind */
function tcTry(q){ var n = _bdNeed, l = _tcLook, r = null; _bdNeed = null; _tcLook = true; try{ r = docSmartParse(q); }catch(e){} _bdNeed = n; _tcLook = l; return r && r.text && !TC_LOST.test(r.text) ? r : null; }
var TC_LOST = /^(?:I did not understand|I am not sure|I cannot do that one by myself yet)/;
function tcAnswer(q, a){
  q = String(q).trim().replace(/^["\u201c]|["\u201d]$/g, ''); a = String(a).trim().replace(/["\u201d]$/, '').slice(0, 500); if(tcSecret(q + ' ' + a)) return tcNo(); if(tcKey(q).length < 3) return { text:tr('That question is too short to teach me.') };
  var now = tcTry(q), L = [tr('When you ask:') + ' ' + q, tr('I say:') + ' ' + a]; if(now) L.push(tr('Now I answer this from your own records or pages. After this I say your words instead, and they do not change by themselves.')); L.push(tr('Everyone who works in this shop can ask this.'));
  return { text:tr('Must I remember this?'), lines:L, confirm:function(){ return tcSave(q, { a:a }); } };
}
function tcMeaning(q, means){
  if(tcSecret(q + ' ' + means)) return tcNo(); var r = tcTry(means);
  if(!r) return bdAsk(tr('I do not know that sentence either. Say it in other words, or say cancel.'), 'any', function(v){ return tcMeaning(q, v); });
  return { text:tr('Must I remember that these mean the same?'), lines:[q, means, tr('My answer now:') + ' ' + r.text], confirm:function(){ return tcSave(q, { m:means }); } };
}
function tcTeach(text){
  var t = String(text || '').trim(), q = tcKey(t), m, l;
  if((m = t.match(/^teach (?:you |me )?the answer\s*:\s*(.+)$/i))) return tcSecret(m[1]) ? tcNo() : bdAsk(tr('Type the answer I must give when you ask:') + ' ' + m[1], 'any', function(v){ return tcAnswer(m[1], v); });
  if((m = t.match(/^it means\s*:\s*(.+)$/i))) return bdAsk(tr('Say it in other words that I know. For example: how much did I sell today'), 'any', function(v){ return tcMeaning(m[1], v); });
  if((m = t.match(/^(?:please )?(?:when|if) (?:i|we|someone|somebody|they|you are) (?:ask|asks|asked)\s*(?:you )?["\u201c:]*\s*(.+?)["\u201d]*\s*[,:]?\s+(?:you )?(?:must )?(?:then )?(?:say|answer|reply|tell (?:me|them|us))\s*[:"\u201c]*\s*(.+)$/i) || t.match(/^(?:as|wanneer) (?:ek|ons|iemand) (?:vra)\s*:?\s*(.+?)\s*[,:]?\s+(?:s\u00ea(?: jy)?|antwoord)\s*:?\s*(.+)$/i) || t.match(/^(?:learn|teach|leer|lerne)\s*:\s*(.+?)\s*=\s*(.+)$/i))) return tcAnswer(m[1], m[2]);
  if((m = t.match(/^["\u201c]?(.+?)["\u201d]? (?:means the same as|beteken dieselfde as|bedeutet dasselbe wie)\s+["\u201c]?(.+?)["\u201d]?$/i))) return tcMeaning(m[1], m[2]);
  if((m = t.match(/^(?:please\s+)?(?:remember|learn|note|keep in mind|onthou|merke dir)\b(.*)$/i)) && tcSecret(m[1])) return tcNo();
  if(/^(?:please\s+)?(?:(?:teach|learn|remember|save)\b[^"]{0,20}\s)?when i say\b.+\s(?:do|run|show|give me|tell me)\s/i.test(t) && (m = docMacroRequest(t))) return m;      // a routine
  if(/^(?:how (?:do|can) i teach you|can i teach you|can you learn|how do you learn|teach you|hoe leer ek jou|kan ek jou leer|kan jy leer|wie bringe ich dir etwas bei|kannst du lernen)(?: something| things| iets)?$/.test(q)) return { text:tr('Yes. Say for example: when I ask what time do we open, say 8 in the morning.'), lines:[tr('If I do not know something, tap Teach me the answer.'), tr('For a short name, say: when I say coke I mean Coca Cola 500ml.'), tr('It stays in this shop only.')], choices:[['What did I teach you?', 'what did I teach you'], ['What did you not understand?', 'what did you not understand']], ask:true };
  if(/^(?:what (?:did|have) (?:i|we) (?:teach|taught) you|what (?:did|have) you learn(?:ed|t)?|show (?:what you )?(?:have )?learned|wat het (?:ek|ons) jou geleer|wat het jy geleer|was hast du gelernt)$/.test(q)){
    l = tcList().slice().reverse(); if(!l.length && !/^what did (?:i|we)|^w/.test(q)) return null; var old = docLearnRequest('what have you learned'), has = old && (old.lines || []).length;
    return l.length || has ? { text:tr('This is what I have learned:'), lines:l.slice(0, 40).map(function(x){ return x.q + ': ' + (x.a || tr('same as') + ' ' + x.m); }).concat(has ? old.lines : []), choices:l.slice(0, 5).map(function(x){ return [tr('Forget:') + ' ' + x.q.slice(0, 40), 'unlearn: ' + x.q]; }), ask:true } : { text:tr('You did not teach me anything yet. Say for example: when I ask what time do we open, say 8 in the morning.') };
  }
  if((m = t.match(/^(?:unlearn\s*:?|forget(?: that| the answer to| what i taught you about)?|vergeet(?: die antwoord op)?|vergiss)\s+(.{3,160})$/i)) && (l = tcList()).length){ var k = tcKey(m[1]), hit = l.filter(function(x){ return tcKey(x.q) === k; })[0] || l.filter(function(x){ return k.length > 3 && tcKey(x.q).indexOf(k) > -1; })[0]; if(hit) return { text:tr('Must I forget this?'), lines:[hit.q + ': ' + (hit.a || hit.m)], confirm:function(){ var z = dlMem(); z.taught = tcList().filter(function(x){ return x.q !== hit.q; }); dlSave(z); return tr('Done. I forgot it.'); } }; }
  if(/^(?:what (?:did|do) you not (?:understand|know)|what did you miss|missed questions|wat het jy nie verstaan nie|was hast du nicht verstanden)$/.test(q)){ l = dlMem().unknown.slice().sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); }).slice(0, 8); return { text:tr(l.length ? 'I did not know these. Tap one to teach me.' : 'I understood everything so far.'), choices:l.map(function(u){ return [u.q.slice(0, 60), 'teach the answer: ' + u.q]; }).concat(l.length ? [['Clear this list', 'clear missed questions']] : []), ask:true }; }
  if(q === 'clear missed questions'){ var c = dlMem(); c.unknown = []; dlSave(c); return { text:tr('Done. The list is empty.') }; }
  return null;
}
/* what he was taught. Only the same words, or for answers nearly the same words when nothing else understood him */
function tcFind(text, near){
  var l = tcList(), k = tcKey(text), x = l.filter(function(i){ return tcKey(i.q) === k; })[0] || null, top = 0;
  if(!x && near){ var W = function(s){ return tcKey(s).split(' ').filter(function(w){ return !/^(?:the|a|an|is|are|do|does|our|my|we|i|to|of|die|is|ons|my|der|das|ist)$/.test(w); }); }, w = W(k); l.forEach(function(i){ if(!i.a) return; var a = W(i.q), n = a.filter(function(z){ return w.indexOf(z) > -1; }).length, s = n / Math.max(1, a.length, w.length); if(n > 1 && s >= 0.66 && s > top){ top = s; x = i; } }); }
  return x;
}
function tcKnown(text, near){
  var x = _tcDepth > 1 ? null : tcFind(text, near);
  if(!x) return null; if(x.a) return { text:x.a, lines:[tr('You taught me this.')] };
  _tcDepth++; try{ var r = docSmartParse(x.m); return r && !TC_LOST.test(r.text || '') ? r : null; } finally { _tcDepth--; }
}
/* the buttons under "I am not sure what you mean" */
function tcMiss(t){ if(!bdStaff() || tcSecret(t)) return docClosest(t); docLearnSeen(t, 'rules'); return [['Teach me the answer', 'teach the answer: ' + t], ['I will say it another way', 'it means: ' + t]].concat(docClosest(t).slice(0, 2)); }

/* ---- everyday shop words ---- */
var TC_GOODS = { suiker:'sugar', zucker:'sugar', brood:'bread', brot:'bread', melk:'milk', milch:'milk', rys:'rice', reis:'rice', olie:'oil', eiers:'eggs', eier:'eggs', seep:'soap', seife:'soap', koffie:'coffee', kaffee:'coffee', tee:'tea', sout:'salt', salz:'salt', meel:'flour', mehl:'flour', hoender:'chicken', vleis:'meat', fleisch:'meat', vis:'fish', fisch:'fish', kaas:'cheese', botter:'butter', aartappels:'potatoes', kartoffeln:'potatoes', uie:'onions', zwiebeln:'onions', pap:'maize meal', mieliemeel:'maize meal', lugtyd:'airtime', coke:'coca cola', coka:'coca cola' };
function tcGoods(s){ var al = dlMem().alias; return s.replace(/[a-z\u00c0-\u00ff]+/gi, function(w){ var e = TC_GOODS[w.toLowerCase()]; return e && !al[w.toLowerCase()] && !docFindProducts(w).length && docFindProducts(e).length ? e : w; }); }
function tcWho(n){ n = String(n || '').replace(/['\u2019]s$/i, '').replace(/^(?:customer|client|kli\u00ebnt)\s+/i, '').trim(); if(n.length < 2 || /^(?:i|we|you|he|she|they|it|who|the customer|a customer|someone|ek|ons|hy|sy|hulle|die kli\u00ebnt)$/i.test(n)) return null; return docCustomer(n).one || null; }
function tcStaff(n){ n = String(n || '').trim(); return n.length > 1 && !/^(?:i|we|you|he|she|they|it|who|the|everyone|anyone)$/i.test(n) ? agentFindUser(n) : null; }
function tcGo(s){ return { go:s }; }
function tcProduct(n, next){ return docFindProducts(String(n).replace(/^(?:the|my|our|some|all|die|der|das)\s+/i, '')).length ? bdProduct(n, next) : null; }
/* two breads in the shop: he asks which one first */
function tcMany(n, a, b){ return tcProduct(n, function(p){ return docSmartParse(a + p.name + b); }); }
function tcPlain(text){
  var s = tcGoods(String(text || '').trim().replace(/^(?:(?:hey|hi|please|blaze|asseblief|bitte)[\s,]+)+/i, '')).replace(/\s+/g, ' '), ask = /\?\s*$/.test(s), m, c, p, u, r; s = s.replace(/[?!.]+$/, '').replace(/[\u2018\u2019]/g, "'"); if(s.length > 140) return null;
  // stock
  if(!ask && ((m = s.match(/^(?:we|i|ons|ek|wir) (?:are|am|is|have|has|het|haben|sind)?\s*(?:now )?(?:out of|run out of|ran out of|sold out of|no more|no|finished|nie meer|geen|kein(?:e|en)?)\s+(.+?)(?: left| anymore| nie)?$/i)) || (m = s.match(/^(.+?) (?:is|are|has|have|ist|sind) (?:all |now |nou |jetzt )?(?:finished|out of stock|sold out|run out|gone|klaar|op|uitverkoop|alle|ausverkauft|aus)$/i)))){
    r = tcProduct(m[1], function(p){ var n = Number(p.stockQty) || 0; if(n <= 0) return { text:p.name + ': ' + tr('Pesa already shows none left.'), lines:[tr('Do you want to order it?')], choices:[['What must I order?', 'what must I order']], ask:true }; return { text:p.name + ': ' + tr('Pesa still shows') + ' ' + n + '.', lines:[tr('If the shelf is empty, some may be sold without the till, broken or stolen. Count first.')], ask:true, choices:[[tr('Set it to 0'), 'set ' + p.name + ' stock to 0'], ['What must I order?', 'what must I order']] }; }); if(r) return r; }
  if((m = s.match(/^(\d{1,5}) (?:x |bags? of |boxes of |cases of |packets of )?(.+?) (?:came in|came|arrived|was delivered|were delivered|delivered|have come|has come|het ingekom|het aangekom|gekry|ist gekommen|sind gekommen|angekommen)(?: today| now| vandag| heute)?$/i)) && docFindProducts(m[2]).length) return tcMany(m[2], 'received ' + m[1] + ' ', '');
  if((m = s.match(/^add (\d{1,5}) to (?:the |my )?(.+?)(?:'s)? (?:stock|voorraad)$/i)) && docFindProducts(m[2]).length) return tcMany(m[2], 'add ' + m[1] + ' ', ' to stock');
  if((m = s.match(/^(?:someone|somebody|they|a thief|iemand|jemand) (?:stole|has stolen|took|het|hat) (\d{1,5}|a|an|one|'n|een|ein(?:e|en)?) (.+?)(?: gesteel| gestohlen| without paying)?$/i)) && docFindProducts(m[2]).length) return tcMany(m[2], (/\d/.test(m[1]) ? m[1] : 1) + ' ', ' stolen');
  if(!ask && (m = s.match(/^(?:the |a |my |some )?(.+?) (?:is|are|was|were|got|has|have) (broken|damaged|expired|spoiled|rotten|off|stolen|stukkend|kaputt|vrot)$/i)) && !/^\d/.test(m[1])){ var why = /expired|spoiled|rotten|off|vrot/i.test(m[2]) ? 'expired' : /stolen/i.test(m[2]) ? 'stolen' : 'damaged'; r = tcProduct(m[1], function(p){ return bdAsk(tr('How many?') + ' (' + p.name + ')', 'whole', function(n){ return docSmartParse(n + ' ' + p.name + ' ' + why); }); }); if(r) return r; }
  if((m = s.match(/^(?:make|sell) (?:the )?(.+?) (?:cheaper|more expensive|for less|for more)$|^(?:reduce|lower|raise|increase|drop|verlaag|verhoog|senke) (?:the |die |den )?(?:selling )?(?:price|prys|preis) (?:of|for|van|von) (?:the |die )?(.+)$/i)) && !/\d/.test(s)){ r = tcProduct(m[1] || m[2], function(p){ return docSmartParse('change price of ' + p.name); }); if(r) return r; }
  if((m = s.match(/^(?:hoeveel|was|wieviel|wie viel) (?:is|kos|kostet|ist) (?:die |der |das )?(.+)$|^(?:wat|was) kos(?:tet)? (?:die |der |das )?(.+)$/i)) && docFindProducts(m[1] || m[2]).length) return tcGo('price of ' + (m[1] || m[2]));
  if((m = s.match(/^(?:is|are) (?:the |my )?(.+?) (?:finished|out of stock|sold out|gone|klaar)$/i)) && docFindProducts(m[1]).length) return tcGo('how many ' + m[1] + ' do we have');
  if((m = s.match(/^(?:do we|do i|have we|het ons|haben wir) (?:still |nog |noch )?(?:have |got |any )*(.+?)(?: left| in stock)?$/i)) && docFindProducts(m[1]).length) return tcGo('how many ' + m[1] + ' do we have');
  // customers
  if((m = s.match(/^(?:what|how much|hoeveel|wat|wie viel|was) (?:does|do|must|skuld|schuldet) (.+?)(?: still| nog| noch)?(?: (?:owe|pay))?(?: us| me| ons| my| uns| mir)?$/i)) && /\b(?:owe|must|skuld|schuldet)\b/i.test(s) && (c = tcWho(m[1]))) return tcGo('how much does ' + c.name + ' owe');
  if((m = s.match(/^(?:did|has|is|het|hat) (.+?) (?:pay|paid|paid up|betaal|bezahlt|settled)(?: yet| already| al| schon| everything| (?:his|her|their|the) (?:account|debt|bill))?$/i) || s.match(/^(?:what is |what's |show )?(.+?)'s (?:balance|account|debt)$/i)) && !/\d/.test(s) && (c = tcWho(m[1]))) return (Number(c.balance) || 0) > 0 ? tcGo('how much does ' + c.name + ' owe') : { text:c.name + ': ' + tr('owes you nothing.') };
  if(!ask && (m = s.match(/^(.+?) (?:just )?(?:gave|handed|brought) (?:me |us )?(?:n\$ ?)?(\d[\d ,.]*?)(?: (cash|card|eft|by card|in cash|wallet))?$/i)) && (c = tcWho(m[1]))) return tcGo(c.name + ' paid ' + m[2] + (m[3] ? ' ' + m[3].replace(/^(?:by|in) /i, '') : ''));
  if(!ask && (m = s.match(/^(?:i |we |ek het |ons het |ich habe )?(?:got|received|collected|gekry|bekommen) (?:n\$ ?)?(\d[\d ,.]*?)(?: (cash|card|eft|wallet))? (?:from|van|von) (.+?)(?: (?:by |in )?(cash|card|eft|wallet))?$/i)) && (c = tcWho(m[3]))) return tcGo(c.name + ' paid ' + m[1] + (m[2] || m[4] ? ' ' + (m[2] || m[4]) : ''));
  if((m = s.match(/^(.+?) (?:wants?|would like|wil|m\u00f6chte) (?:to pay|to settle|betaal|bezahlen|zahlen)(?: (?:his|her|their|the) (?:account|debt|bill))?$|^(?:record |take )?(?:a )?payment (?:from|by|for) (.+)$/i)) && (c = tcWho(m[1] || m[2])) && !/\d/.test(s)) return (Number(c.balance) || 0) > 0 ? bdAsk(tr('How much did they pay?') + ' (' + c.name + ')', 'money', function(v){ return docSmartParse(c.name + ' paid ' + v); }, { lines:[tr('They owe') + ' ' + fmtMoney(c.balance) + '.'], choices:[[fmtMoney(c.balance), String(c.balance)]] }) : { text:c.name + ': ' + tr('owes you nothing.') };
  if((m = s.match(/^(.+?) (?:wants?|needs?|would like|asks? for|wil|vra|m\u00f6chte) (?:his |her |their |an? |the |'n |sy |haar |eine? |seine? )?(invoice|faktuur|rechnung|quote|quotation|kwotasie|angebot|statement|staat|kontoauszug)(?: h\u00ea)?$/i)) && (c = tcWho(m[1]))) return tcGo(/^(?:inv|fak|rech)/i.test(m[2]) ? 'make an invoice for ' + c.name : /^(?:quo|kwo|ang)/i.test(m[2]) ? 'make a quote for ' + c.name : 'statement for ' + c.name);
  if((m = s.match(/^(?:send|email|give|stuur|sende) (.+?) (?:his |her |their |an? |the |sy |haar )(?:account )?(?:statement|staat|kontoauszug)$/i)) && (c = tcWho(m[1]))) return tcGo('statement for ' + c.name);
  if((m = s.match(/^(?:remind|herinner|erinnere) (.+?) (?:to pay|about (?:his|her|their|the) (?:debt|account|money)|om te betaal|zu bezahlen)$|^send (?:a )?(?:payment )?reminder to (.+)$|^chase (.+?)(?: for (?:the )?money)?$/i)) && (c = tcWho(m[1] || m[2] || m[3]))) return (Number(c.balance) || 0) > 0 ? tcGo('write a reminder for ' + c.name) : { text:c.name + ': ' + tr('owes you nothing.') };
  if(((m = s.match(/^(?:what is |what's |give me |wat is |was ist )?(?:the |die )?(?:phone |cell |telephone |telefoon)?(?:number|nommer|nummer) (?:of|for|van|von) (.+)$/i)) || (m = s.match(/^(?:call|phone|ring|contact|bel|skakel|ruf) (.+?)(?: an)?$|^(?:what is |what's |give me |wat is |was ist )?(.+?)(?:'s)? (?:phone |cell |telephone |telefoon|foon)?(?:number|nommer|nummer|cell|phone|contact)$/i))) && (c = tcWho(m[1] || m[2]))) return c.phone ? { text:c.name + ': ' + c.phone, lines:c.email ? [c.email] : [] } : tcGo('call ' + c.name);      // no number yet: he asks for it
  if((m = s.match(/^([a-z\u00c0-\u00ff][a-z\u00c0-\u00ff' -]{1,40}?) (?:is|ist) (?:a |my |our |'n |ein )?(?:new|nuwe|neuer) (?:customer|client|kli\u00ebnt|kunde)$/i)) && !/^(?:who|this|that|he|she|it|there|when|what)$/i.test(m[1])) return tcGo('add customer ' + m[1]);
  if((m = s.match(/^(?:who is|who's|tell me about|wie is|wer ist) (.+)$/i)) && (c = tcWho(m[1]))) return { text:c.name + ', ' + tr('customer') + '.', lines:[(Number(c.balance) || 0) > 0 ? tr('They owe') + ' ' + fmtMoney(c.balance) + '.' : tr('Owes you nothing.')].concat(c.phone ? [c.phone] : [], c.email ? [c.email] : []) };
  if((m = s.match(/^(?:does|do|skuld|schuldet) (.+?)(?: still| nog| noch)?(?: owe)?(?: us| me| ons| my| uns| mir)?(?: money| anything| geld)?$/i)) && /\b(?:owe|skuld|schuldet)\b/i.test(s) && (c = tcWho(m[1]))) return (Number(c.balance) || 0) > 0 ? tcGo('how much does ' + c.name + ' owe') : { text:c.name + ': ' + tr('owes you nothing.') };
  if(/^wer schuldet (?:mir|uns)(?: noch)?(?: geld)?$/i.test(s)) return tcGo('who owes me');
  if(/^my (?:phone|tablet|laptop|computer) (?:is|was|got) (?:stolen|lost|broken|gone)$|^the (?:shower|toilet|door|window|light|lamp|fridge|freezer) (?:is (?:broken|leaking|stuck|blocked|not working)|does not work|doesn't work)$/i.test(s)) return { text:'I did not understand that yet.', stop:true };
  // till, staff, money
  if(/^(?:is|are) (?:the |a |any |my )?tills? (?:still )?open(?: now)?$|^(?:which|what) tills? (?:is|are) open$|^is die kasregister oop$|^ist die kasse offen$/i.test(s)){ var o = (State.tillSessions || []).filter(function(t){ return t.status === 'open'; }); return { text:o.length ? tr('Yes, open now:') + ' ' + o.length : tr('No till is open right now.'), lines:o.slice(0, 8).map(function(t){ return (t.cashierName || tr('Till')) + ', ' + tr('since') + ' ' + new Date(t.openedAt).toLocaleString(uiLocale(), { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }); }), choices:o.length ? null : [['Open the till', 'open the till']], ask:!o.length }; }
  if((m = s.match(/^(?:who|wie|wer) (?:has |het |hat )?(?:worked|came to work|clocked in|gewerk|ingeklok|gearbeitet)( today| yesterday| vandag| gister| heute| gestern)?$/i))){ var d = todayKey(new Date(Date.now() - (/yest|gister|gestern/i.test(m[1] || '') ? 864e5 : 0))), w = (State.clockLogs || []).filter(function(x){ return todayKey(new Date(x.inAt)) === d; }), T = function(x){ return new Date(x).toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }); }; return { text:w.length ? tr('Clocked in that day:') + ' ' + w.length : tr('Nobody clocked in that day. I only see staff who clock in.'), lines:w.slice(0, 15).map(function(x){ return (x.userName || '') + ', ' + T(x.inAt) + (x.outAt ? ' ' + tr('to') + ' ' + T(x.outAt) : ''); }) }; }
  if((m = s.match(/^(?:is|ist) (.+?) (?:at work|here|in|working|clocked in|on duty|aan die werk|hier|by die werk|bei der arbeit)(?: today| now| vandag| heute)?$/i)) && (u = tcStaff(m[1])) && !tcWho(m[1])){ var g = clockOpenLog(u.id); return { text:u.name + ': ' + (g ? tr('clocked in since') + ' ' + new Date(g.inAt).toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }) : tr('not clocked in right now.')), lines:g ? [] : [tr('I only see staff who clock in.')] }; }
  if(/^(?:how much|what) (?:is|are|was|were) (?:the |my |our )?(?:total )?(?:wages|salaries|payroll|pay)(?: this month| for this month)?$|^(?:total wages|wages this month|payroll this month|hoeveel is die lone|hoeveel is die salarisse)$/i.test(s)) return tcGo('open payroll');
  if(/^(?:what is|what's|how much is|show me|wat is|was ist) (?:my|our|the|ons|die|mein|unser) (?:profit|wins|gewinn)$/i.test(s)) return tcGo('what is my profit today');
  if(/^(?:the )?(?:internet|network|wifi|data) (?:is )?(?:down|off|gone|not working|finished|does not work|doesn't work)$|^(?:there is |we have )?no (?:internet|network|data)$|^(?:what (?:happens|if) (?:when |if )?(?:the |there is )?(?:internet is down|no internet))$|^(?:does (?:it|pesa) work|can (?:i|we) (?:sell|work)) (?:offline|without (?:the )?(?:internet|data|wifi))$|^(?:die internet is af|geen internet|kein internet)$/i.test(s)) return { text:tr('You can keep selling. Pesa saves everything on this device and sends it to your other devices when the internet is back.'), lines:[tr('Do not clear the browser data or remove the app before it has sent everything.'), tr('Email and web questions wait until you are online.')] };
  if(/^(?:where|how) (?:do|can|must) (?:i|we) (?:change|add|put|upload|set) (?:the |my |our |a )?logo$/i.test(s)) return tcGo('change my logo');
  return null;
}
(function(){
  if(typeof doFirst !== 'function' || typeof docSmartParse !== 'function') return;
  var df = doFirst, inn = 0;
  function mine(text, teach){
    if(!bdStaff() || inn > 2) return null; var r = null; inn++;
    try{ r = (teach && !_tcLook ? tcTeach(text) || tcKnown(text) : null) || tcPlain(text); if(r && r.go && !r.text){ var g = r.go; r = tcKey(g) === tcKey(text) ? null : docSmartParse(g); if(r && TC_LOST.test(r.text || '') && !r.page) r = null; } }catch(e){ r = null; } finally { inn--; }
    return r;
  }
  doFirst = function(text){
    if(_bdIn) return df.apply(this, arguments);
    if(!_bdNeed){ var a = mine(text, true); return a || df.apply(this, arguments); }
    // Blaze asked something: a clear new sentence is a new request, all the rest is the answer first
    if(_bdNeed.kind === 'text'){ var n = _bdNeed; _bdNeed = null; var b = mine(text, false); if(b) return b; _bdNeed = n; }
    return df.apply(this, arguments) || (_bdNeed ? null : mine(text, true));
  };
  var sp = docSmartParse;
  docSmartParse = function(t){ var r = sp.apply(this, arguments); if(!_tcLook && r && TC_LOST.test(r.text || '') && !_bdNeed && bdStaff()){ var g = /^(?:when|if|remember|learn|add|create|new|record|tell|message|write|note)\b/i.test(t) ? t : tcGoods(String(t || '')), k = g !== t ? sp.call(this, g) : null; if(k && !TC_LOST.test(k.text || '')) return k; k = tcKnown(t, true); if(k) return k; } return r; };
})();
