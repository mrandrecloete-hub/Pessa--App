/* ---- Blaze fills in and reasons (2026-12-27) ----
 * bzFill: a sentence with details in any order becomes the filled in form (customer, product, expense, order, leave) or the known command
 * (credit sale, payment, price, wastage). Nothing is saved without the owner's Confirm, the same as everywhere else.
 * bzReason: "why", "should I", "what if" and "can I" questions. Every figure is worked out here from the shop's records, so it is exact and works
 * without internet and without his model. Where Pesa cannot know something (the bank balance, how buyers react) he says so.
 * Both run first in docSmartParse (tools/blaze_words.js calls bzThink). Spec: tests/specs/reason_t.js */
var BR_ASK = /^(?:how|what|which|who|whom|when|where|why|can|could|should|shall|if|is|are|am|do|does|did|will|would|explain|show|hoe|wat|wie|waarom|hoekom|kan|moet|is daar)\b/i;
function brLow(s){ return String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim(); }
function brR(n){ return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
function brPct(a, b){ return b ? Math.round((a / b) * 1000) / 10 : 0; }
function brQ(n){ return Math.round(Number(n) * 10) / 10; }
function brNum(s){ var n = parseFloat(String(s == null ? '' : s).replace(/(\d)[, ](?=\d{3}(?:\D|$))/g, '$1').replace(',', '.')); return isFinite(n) ? n : NaN; }
var BR_AMT = '(?:n\\$|nad|\\$)?\\s*(\\d{1,3}(?:[, ]\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?:\\s*(?:n\\$|nad|dollars?|rand))?';
/* Afrikaans command words, and slips, before the sentence is read */
function brNorm(t){
  return String(t || '').trim().replace(/[?!.\s]+$/, '').replace(/^(?:(?:hey|hi|hello|ok|okay|please|pls|asseblief|blaze|so)[\s,!.]+)+/i, '').replace(/(?:[\s,]+(?:please|pls|asseblief|thanks|dankie))+$/i, '')
    .replace(/^voeg\s+('?n\s+)?(.+?)\s+by\b[\s,:]*/i, 'add $1$2 ').replace(/\b(?:nuwe)\b/gi, 'new').replace(/\b(?:kli[e\u00eb]nt|klient)(?=\s|,|:|$)/gi, 'customer').replace(/\b(?:verskaffer)\b/gi, 'supplier').replace(/\bproduk\b/gi, 'product')
    .replace(/^(?:ek|ons) het\s+(?:n\$\s*)?([\d.,]+)\s+(?:betaal|uitgegee|spandeer)\s+(?:vir|aan|op)\s+/i, 'i paid $1 for ').replace(/\bbrandstof\b/gi, 'fuel').replace(/\bkrag\b/gi, 'electricity').replace(/\bhuur\b/gi, 'rent').replace(/\beergister\b/gi, 'day before yesterday').replace(/\bgister\b/gi, 'yesterday').replace(/\s+/g, ' ');
}
/* a day in words: returns { key:'yyyy-mm-dd', cut:the words } or null. fwd: a day without a year is the next one, else the last one */
var BR_MON = 'jan(?:uary|uarie)?|feb(?:ruary|ruarie)?|mar(?:ch)?|maart|apr(?:il)?|may|mei|june?|junie|july?|julie|aug(?:ust|ustus)?|sep(?:t|tember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|des(?:ember)?';
function brMon(s){ s = String(s).toLowerCase().slice(0, 3); var i = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(s === 'maa' ? 'mar' : s === 'mei' ? 'may' : s === 'okt' ? 'oct' : s === 'des' ? 'dec' : s); return i; }
function brDate(t, fwd){
  var s = String(t || ''), n = new Date(), day = function(k){ return new Date(n.getFullYear(), n.getMonth(), n.getDate() + k); }, m, d = null;
  if((m = s.match(/\b(?:the )?day before yesterday\b/i))) d = day(-2);
  else if((m = s.match(/\byesterday\b(?: (?:morning|afternoon|evening))?/i))) d = day(-1);
  else if((m = s.match(/\b(?:today|this morning|this afternoon|tonight|just now)\b/i))) d = day(0);
  else if((m = s.match(/\btomorrow\b/i))) d = day(1);
  else if((m = s.match(/\b(\d{1,2}) days ago\b/i))) d = day(-Number(m[1]));
  else if((m = s.match(/\b(?:on )?(20\d\d)-(\d\d?)-(\d\d?)\b/))) d = new Date(+m[1], m[2] - 1, +m[3]);
  else if((m = s.match(/\b(?:on )?(\d\d?)\/(\d\d?)\/(20\d\d)\b/))) d = new Date(+m[3], m[2] - 1, +m[1]);
  else if((m = s.match(new RegExp('\\b(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (' + BR_MON + ')\\b(?:,? (20\\d\\d))?', 'i'))) || (m = s.match(new RegExp('\\b(?:on )?(' + BR_MON + ') (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (20\\d\\d))?', 'i')))){
    var num = /^\d/.test(m[1]), dd = +(num ? m[1] : m[2]), mo = brMon(num ? m[2] : m[1]); if(mo < 0 || dd < 1 || dd > 31) return null;
    d = new Date(m[3] ? +m[3] : n.getFullYear(), mo, dd); if(d.getDate() !== dd) return null;
    if(!m[3] && !fwd && d > day(0)) d = new Date(n.getFullYear() - 1, mo, dd); if(!m[3] && fwd && d < day(-60)) d = new Date(n.getFullYear() + 1, mo, dd);
  } else if((m = s.match(/\b(?:on |last |this |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i))){
    var w = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(m[1].toLowerCase()), df = w - n.getDay(); d = day(fwd ? (df < 0 ? df + 7 : df) : (df > 0 ? df - 7 : df === 0 && /last/i.test(m[0]) ? -7 : df));
  }
  if(!d || isNaN(d.getTime())) return null;
  return { d:d, key:todayKey(d), cut:m[0], label:d.toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' }) };
}
function brPick(name){ var h = bzeProducts(name); if(h.length === 1) return h[0]; var low = brLow(name), ex = h.filter(function(p){ return brLow(p.name) === low; }); return ex.length === 1 ? ex[0] : docPick(String(name).trim()); }
function brWhich(name){ var h = bzeProducts(name); return h.length > 1 ? { text:'Which one do you mean?', lines:h.slice(0, 8).map(function(p){ return p.name + ', ' + fmtMoney(p.sellPrice); }).concat(['Say it again with the full name.']) } : null; }
/* "20 oil and 30 bread" */
function brItems(list){
  var out = { items:[], bad:[] };
  String(list || '').split(/\s*(?:,|;|\+|\band\b|\ben\b)\s*/i).forEach(function(x){ if(!x.trim()) return;
    var m = x.match(new RegExp('^(\\d+(?:[.,]\\d+)?)\\s*(?:x\\s+|units? of |of |more )?(.+?)(?:\\s+(?:at|@|for|teen)\\s+' + BR_AMT + '(?:\\s*(?:each|elk|per \\w+))?)?$', 'i')); if(!m){ out.bad.push(x); return; }
    var p = brPick(m[2]); if(!p){ out.bad.push(m[2]); return; } out.items.push({ p:p, qty:brNum(m[1]), cost:m[3] ? brNum(m[3]) : NaN }); });
  return out;
}
function brBad(list){ return { text:'I could not match these products: ' + list.join(', ') + '. Nothing was changed.', lines:list.map(function(x){ var h = bzeProducts(x); return h.length ? x + ': which one? ' + h.slice(0, 5).map(function(p){ return p.name; }).join(', ') : x + ': not in your stock list'; }) }; }

/* takes a labelled detail out of the sentence */
function brTake(o, re, i){ var m = o.s.match(re); if(!m) return ''; o.s = o.s.replace(m[0], ' , '); return String(m[i || 1] || '').trim().replace(/^[\s,]+|[\s,.]+$/g, ''); }
var BR_STOP = '(?=\\s*(?:,|;|$)|\\s+(?:and|with|en|met)\\s+(?:her|his|their|the|a|an|phone|number|cell|email|address|credit|limit|note|we|i|it|cost|sell|stock)\\b|\\s+(?:phone|number|cell|email|e-mail|address|limit|notes?|credit limit)\\b)';
function brCustomer(t){
  var m = t.match(/^(?:i have |we have |there is |i need to )?(?:add|create|new|register|save|a new)?\s*(?:a |an )?(?:new )?(?:credit )?(?:customer|client)\b[\s,:]*(.+)$/i); if(!m || !/^(?:i have|we have|there is|i need to|add|create|new|register|save|a new)/i.test(t)) return null;
  if(!/,|\b(?:called|named|name is|her|his|their|lives?|stays?|address|email|e-mail|limit|note|and|genaamd|woon|nommer|number is|with)\b|@/i.test(m[1])) return null;       // the short command is already understood
  var next = '', o = { s:m[1] }, nx = o.s.match(/[\s,]+(?:and|then|and then|en)\s+(?:make (?:an? )?)?(invoice|quote|bill)\s+(?:him|her|them|for (?:him|her|them)|hom|haar)?\s*(?:for|with|vir)?\s*(.+)$/i); if(nx){ next = nx; o.s = o.s.slice(0, nx.index); }
  var email = paEmailIn(o.s); if(email) o.s = o.s.replace(new RegExp('(?:(?:and |her |his |their |the )*e-?mail(?: address)?(?: is|:)?\\s*)?' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' , ');
  var phm = o.s.match(/(?:\+?264|0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}/), phone = phm ? phm[0].replace(/[\s-]/g, '') : ''; if(phone) o.s = o.s.replace(new RegExp('(?:(?:and |with |her |his |their |the )*(?:phone|cell(?:phone)?|mobile|tel(?:ephone)?|contact|number|nommer)(?: number)?(?: is|:)?\\s*)?' + phm[0].replace(/[+]/g, '\\+'), 'i'), ' , ');
  var note = brTake(o, /(?:^|[\s,])(?:and )?(?:a )?notes?(?: is| that|:)?\s+(.+)$/i), lim = brTake(o, new RegExp('(?:[\\s,]|^)(?:and |with )?(?:a )?(?:credit )?limit(?: of| is|:)?\\s*' + BR_AMT, 'i'));
  var addr = brTake(o, /(?:^|[\s,])(?:and |her |his |their |the |with )*(?:address(?: is|:)?|(?:and )?(?:she |he |they |who )?(?:lives?|stays?|woon|bly)(?: in| at)?)\s+(.+?)(?=\s*(?:;|$)|\s*,\s*,|\s+,)/i);
  var name = o.s.split(',').map(function(x){ return x.trim(); }).filter(Boolean)[0] || ''; name = name.replace(/^(?:(?:is |the |her |his |their |my )*name(?: is|:)?|is called|called|named|genaamd|is)\s+/i, '').replace(/\s+(?:and|with|her|his|their|she|he|who|phone|number|is|en|met)$/i, '').trim();
  if(!name || name.length > 60 || /\d/.test(name)) return { text:'What is the customer\u2019s name? For example: add customer Maria Shikongo, phone 0812345678, lives in Katutura.' };
  name = paNice(name); if((State.customers || []).some(function(c){ return brLow(c.name) === brLow(name); })) return { text:name + ' is already a customer. Nothing was changed.' };
  var a = paAgent('credit'), after = next ? 'make an ' + (/quote/i.test(next[1]) ? 'quote' : 'invoice') + ' for ' + name + ' for ' + next[2] : ''; if(/^make an quote/.test(after)) after = after.replace('an quote', 'a quote');
  var lines = [['Name', name], ['Phone', phone], ['Email', email], ['Address', addr], ['Credit limit', lim ? fmtMoney(brNum(lim)) : ''], ['Notes', note]].filter(function(x){ return x[1]; }).map(function(x){ return x[0] + ': ' + x[1]; });
  if(after) lines.push('When it is saved, say: ' + after);
  return paFormJob(a, { say:tr('opening Add customer and filling it in for') + ' ' + name + '.', lines:lines, open:function(){ handleDrawerAction('tab-credit'); openCustomerSheet(null); },
    fields:[['cfName', name, 'Name'], ['cfPhone', phone, 'Phone'], ['cfEmail', email, 'Email'], ['cfAddress', addr, 'Address'], ['cfLimit', lim ? brNum(lim) : '', 'Credit limit'], ['cfNotes', note, 'Notes']], button:'cfSave', buttonName:'Save', confirmLabel:'Save customer', done:name + ' ' + tr('is saved as a customer.') + (after ? ' ' + tr('Now say:') + ' ' + after : '') });
}
function brProduct(t){
  var many = t.match(/^(?:add|create|new)\s+(?:\d+\s+|some\s+|these\s+)?(?:new\s+)?(?:products|items)\b[\s:,]*(.+)$/i);
  if(many){
    var rows = [], bad = []; many[1].split(/\s*(?:,|;|\band\b|\ben\b)\s*/i).forEach(function(x){ if(!x.trim()) return; var k = x.trim().match(new RegExp('^(.*?[a-z].*?)\\s+(?:price |sell |for |at |@ )?' + BR_AMT + '$', 'i')); if(k && brNum(k[2]) > 0) rows.push({ name:paNice(k[1]), sell:brNum(k[2]) }); else bad.push(x.trim()); });
    if(rows.length < 2 || bad.length) return { text:'Give each product with its selling price, for example: add products: sugar 42, salt 12 and tea 25.', lines:bad.map(function(b){ return 'No price for: ' + b; }) };
    var dup = rows.filter(function(r){ return (State.products || []).some(function(p){ return brLow(p.name) === brLow(r.name); }); }); if(dup.length) return { text:'Already in your stock list: ' + dup.map(function(r){ return r.name; }).join(', ') + '. Nothing was changed.' };
    return { text:'Add these ' + rows.length + ' products?', lines:rows.map(function(r){ return r.name + ': ' + fmtMoney(r.sell); }).concat(['Cost and stock are 0 for now. Fill them in on Stock, so your profit is right.']), confirmLabel:'Add products', confirm:function(){
      var now = new Date().toISOString(); rows.forEach(function(r){ refs.products.doc().set({ name:r.name, category:'', unit:'', costPrice:0, sellPrice:r.sell, stockQty:0, lowStock:null, barcode:'', expiryDate:'', supplierId:'', createdAt:now, updatedAt:now }); });
      logAudit('create', 'product', null, 'Blaze added ' + rows.length + ' products: ' + rows.map(function(r){ return r.name; }).join(', ')); syncNowSafe(); return rows.length + ' products added.'; } };
  }
  var m = t.match(/^(?:(?:i|we) (?:have |got |have got |want to add |need to add )?|there is |add |create |register )?(?:a |an )?(?:new )?(?:product|item)\b[\s,:]*(.+)$/i); if(!m || /^(?:products?|items?)\b/i.test(t)) return null;
  if(/^(?:add|create|new)\s+(?:a\s+|new\s+)?product\s+[^,]+?(?:\s+(?:price|sell|selling|cost|stock|qty|quantity)\s+[\d.]+)+$/i.test(t)) return null;      // the short command is already understood
  var o = { s:' ' + m[1] };
  var bar = brTake(o, /\bbar ?code(?: is|:)?\s*(\d{6,14})\b/i), exp = o.s.match(/\b(?:it |that )?(?:expires?|expiry(?: date)?|best before|use by)(?: is| on|:)?\s+/i), ex = null;
  if(exp){ var tail = o.s.slice(exp.index + exp[0].length); ex = brDate(tail, true); if(ex) o.s = o.s.slice(0, exp.index) + ' , ' + tail.replace(ex.cut, ' '); }
  var low = brTake(o, /\b(?:low stock|alert|warn(?: me)?)(?: level)?(?: at| is| of|:)?\s*(\d+)/i), cat = brTake(o, /\bcategory(?: is|:)?\s+([a-z][a-z ]*?)(?=\s*(?:,|$)|\s+and\b)/i);
  var cost = brTake(o, new RegExp('\\b(?:(?:it |that |which )?costs?(?: me| us| price)?(?: is|:)?|bought (?:it )?(?:at|for)|(?:i |we )?(?:buy|bought|get|got) (?:it |them )?(?:at|for)|buying (?:price|at|for)|cost price|koop(?:prys)?(?: vir| teen)?)\\s*' + BR_AMT, 'i'));
  var sell = brTake(o, new RegExp('\\b(?:(?:i |we )?(?:want to )?sell(?:s|ing)?(?: it| them)?(?: price)?(?: is|:| at| for)?|price(?: is|:)?|verkoop(?:prys)?(?: dit)?(?: vir| teen)?)\\s*' + BR_AMT, 'i'));
  var stock = brTake(o, /\b(?:(?:and )?(?:we|i) (?:have|got)(?: got)?|with|stock(?: is|:| of)?|qty|quantity|there are)\s*(\d+(?:[.,]\d+)?)(?:\s*(?:in stock|units?|of them|left|in the shop))?/i) || brTake(o, /\b(\d+(?:[.,]\d+)?)\s*in stock\b/i);
  if(!sell) sell = brTake(o, new RegExp('\\b(?:at|for)\\s*' + BR_AMT, 'i'));
  var sup = paSupplierIn(o.s); if(sup) o.s = o.s.replace(new RegExp('(?:\\b(?:from|supplier(?: is)?)\\s+)?' + sup.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' , ');
  var name = o.s.split(',').map(function(x){ return x.trim(); }).filter(Boolean)[0] || ''; name = paNice(name.replace(/^(?:is |the |its )*(?:called|named|name(?: is|:)?|is)\s+/i, '').replace(/(?:\s+(?:and|with|it|i|we|that|which|en|met))+$/i, '').trim());
  if(!name) return { text:'What is the product called? For example: new product Sugar 2kg, cost 30, sell 42, we have 24.' };
  if((State.products || []).some(function(p){ return brLow(p.name) === brLow(name); })) return { text:name + ' is already in your stock list. Nothing was changed.' };
  if(!(brNum(sell) > 0)) return { text:'What do you sell ' + name + ' for? For example: new product ' + name + ', cost 30, sell 42, we have 24.' };
  var c = brNum(cost), s = brNum(sell), a = paAgent('stock');
  var lines = [['Name', name], ['Cost', cost ? fmtMoney(c) : ''], ['Selling price', fmtMoney(s)], ['In stock', stock], ['Low stock alert', low], ['Barcode', bar], ['Category', cat && paNice(cat)], ['Supplier', sup && sup.name], ['Expires', ex && ex.label]].filter(function(x){ return x[1]; }).map(function(x){ return x[0] + ': ' + x[1]; });
  if(cost && c >= s) lines.push('Careful: the cost is not below the selling price, so you make no profit on it.'); if(!cost) lines.push('No cost given, so profit on it cannot be worked out until you fill it in.');
  return paFormJob(a, { say:'opening Add product and filling it in for ' + name + '.', lines:lines, open:function(){ handleDrawerAction('tab-stock'); openProductSheet(null); },
    fields:[['pfName', name, 'Name'], ['pfCost', cost ? c : '', 'Cost'], ['pfSell', s, 'Selling price'], ['pfStock', stock ? brNum(stock) : '', 'Stock'], ['pfLow', low, 'Low stock alert'], ['pfBarcode', bar, 'Barcode'], ['pfCat', cat ? paNice(cat) : '', 'Category'], ['pfSup', sup ? sup.id : '', 'Supplier'], ['pfExpiry', ex ? ex.key : '', 'Expiry date']], button:'pfSave', buttonName:'Save', confirmLabel:'Save product', done:name + ' ' + tr('is saved in your stock.') });
}
function brCat(w){
  w = brLow(w); return /electric|power|nampower|krag/.test(w) ? 'Electricity' : /\bwater\b/.test(w) ? 'Water' : /\brent\b/.test(w) ? 'Rent' : /transport|fuel|petrol|diesel|taxi|delivery/.test(w) ? 'Transport' : /wage|salar|loon/.test(w) ? 'Wages' : /airtime|\bdata\b|internet|wifi/.test(w) ? 'Airtime/Data' : /repair|maintenance|\bfix/.test(w) ? 'Maintenance' : /\bstock\b|goods|wholesal/.test(w) || (bzeProducts(w.replace(/^\d+\s*(?:x )?/, '')).length ? 1 : 0) ? 'Stock purchase' : 'Other';
}
function brExpense(t){
  var who = paCustomerIn(t.split(/\bpaid\b/i)[0]); if(/\bpaid\b/i.test(t) && who) return null;
  var s = t, via = '', m = s.match(/[\s,]*\b(?:and )?(?:i |we )?(?:paid |pay )?(?:it )?(?:by|with|from|using|via|met|per)\s+(?:the |my |a )?(cash|card|bank|eft|transfer|drawer|till|kontant|kaart)(?: drawer| account| transfer)?\b/i); if(m){ via = m[1].toLowerCase(); var cut = s.replace(m[0], ' '); s = /\bpaid\b/i.test(m[0]) && !/\b(?:paid|bought|spent)\b/i.test(cut) ? s.replace(m[0], ' paid ') : cut; }
  var d = brDate(s, false); if(d) s = s.replace(d.cut, ' ');
  var rep = /\b(?:every|each) month\b|\bmonthly\b/i.test(s); if(rep) s = s.replace(/\b(?:every|each) month\b|\bmonthly\b/ig, ' ');
  s = s.replace(/[\s,.;]*\b(?:and )?(?:please )?(?:write|note|put|jot|record|save|add|log|enter|book|skryf|teken) (?:it|that|this|dit) ?(?:down|in|as an expense|for me|neer|aan|op)?(?: please| asseblief)?[\s.!]*$/i, '');
  s = s.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/[\s,]+$/, '').trim(); var amt, what;
  if((m = s.match(new RegExp('^(?:i |we )?(?:have |just )*(?:paid|spent|spend|pay|bought|buy)\\s+' + BR_AMT + '\\s+(?:worth of |for |on |of )?(.+)$', 'i')))){ amt = m[1]; what = m[2]; if(/^bought|^(?:i|we) (?:have |just )*bought/i.test(s) && !/n\$/i.test(m[0]) && !/worth of|for/i.test(m[0])) return null; }
  else if((m = s.match(new RegExp('^(?:i |we )?(?:have |just )*(?:paid|spent|bought|buy)\\s+(?:for )?(.+?)\\s+(?:for|at|of|was|costs?|:)?\\s*' + BR_AMT + '(?:\\s+(salary|wages?))?$', 'i')))){ what = m[1] + (m[3] ? ' ' + m[3] : ''); amt = m[2]; }
  else if((m = s.match(new RegExp('^(?:i |we )?(?:have |just )*(?:paid)\\s+(.+?)\\s+' + BR_AMT + '\\s+(?:for |as |in )?(?:her |his |their )?(.+)$', 'i')))){ what = m[1] + ' ' + m[3]; amt = m[2]; }
  else if((m = s.match(new RegExp('^(?:the )?(.+?)(?: bill| account)?\\s+(?:of|for)?\\s*' + BR_AMT + '\\s+(?:was |is |has been |got )?paid$', 'i')))){ what = m[1]; amt = m[2]; }
  else if((m = s.match(new RegExp('^(?:record|add|log|capture|enter|book)\\s+(?:an? )?expense\\s+(?:of\\s+)?' + BR_AMT + '\\s+(?:for|on)\\s+(.+)$', 'i'))) && (d || rep)){ amt = m[1]; what = m[2]; }
  else return null;
  amt = brNum(amt); what = String(what || '').replace(/^(?:the|my|some|for)\s+/i, '').trim(); if(!(amt > 0) || !what || what.length > 80 || /^(?:me|us|him|her|them)\b/i.test(what)) return null;
  var sup = paSupplierIn(what); if(sup && !/\bfor\b/i.test(what)) return paPaySupplier('pay ' + sup.name + ' ' + amt);
  var u = agentFindUser(what); if(u && /salar|wage|loon/i.test(t)) what = u.name + ' salary';
  var cat = brCat(what), paid = /card|kaart/.test(via) ? 'Card' : /bank|eft|transfer/.test(via) ? 'Bank' : 'Cash drawer', now = new Date(), today = todayKey();
  if(d && d.key > today) return { text:'That day has not come yet. Tell me when it is paid and I record it.' };
  try{ if(d && d.key !== today && peMonthFiled(d.key.slice(0, 7))) return { text:'The books of ' + peMonthName(d.key.slice(0, 7)) + ' are already filed, so I cannot add an expense on ' + d.label + '. Nothing was changed.' }; }catch(e){}
  var past = d && d.key !== today, lines = []; if(past) lines.push('Date: ' + d.label); if(rep) lines.push('It repeats every month.'); if(cat === 'Stock purchase') lines.push('This records the money only. To add the goods, say: add 20 bread to stock.');
  return { text:'Record an expense of ' + fmtMoney(amt) + ' for ' + what + ' (' + cat + ', paid from ' + paid.toLowerCase() + ')?', lines:lines, confirmLabel:'Record it', confirm:function(){
    var at = past ? new Date(d.d.getFullYear(), d.d.getMonth(), d.d.getDate(), 12) : now, doc = { category:cat, amount:amt, note:what, paidFrom:paid, ref:'', createdAt:at.toISOString() }; if(paid === 'Cash drawer' && !past && State.till && State.till.current) doc.tillId = State.till.current.id; if(rep){ doc.repeat = 'monthly'; doc.repeatDay = at.getDate(); }
    refs.expenses.doc().set(doc); logAudit('create', 'expense', null, 'Blaze recorded expense ' + fmtMoney(amt) + ' (' + cat + ')' + (past ? ' dated ' + d.key : '')); syncNowSafe(); return 'Expense recorded' + (past ? ' on ' + d.label : '') + '.'; } };
}
function brOrder(t){
  var m = t.match(/^(?:(?:i|we) (?:want to |need to )?)?(?:order|make an order (?:of|for)|bestel)\s+(.+?)\s+(?:from|by|van)\s+(.+)$/i); if(!m || !/^\d/.test(m[1])) return null;
  var sup = paSupplierIn(m[2]); if(!sup) return { text:'I could not find a supplier called ' + m[2] + '. Add them first: add supplier ' + m[2] + '.' };
  var f = brItems(m[1]); if(f.bad.length || !f.items.length) return brBad(f.bad);
  var items = f.items.map(function(x){ return { productId:x.p.id, name:x.p.name, qty:x.qty, cost:isFinite(x.cost) ? x.cost : Number(x.p.costPrice) || 0 }; }), tot = brR(items.reduce(function(a, x){ return a + x.qty * x.cost; }, 0));
  return paFormJob(paAgent('suppliers'), { say:'opening a purchase order for ' + sup.name + ' and filling it in.', lines:items.map(function(x){ return x.qty + ' x ' + x.name + ' at ' + fmtMoney(x.cost); }).concat(['Total: ' + fmtMoney(tot), 'It is saved as a draft. Nothing is sent to the supplier.']),
    open:function(){ openPOFormSheet(null, { supplierId:sup.id, items:items }); }, button:'poSaveBtn', buttonName:'Save as draft', confirmLabel:'Save the draft order', done:'The draft order for ' + sup.name + ' is saved.' });
}
function brReceive(t){
  var m = t.match(/^(?:(?:i|we) )?(?:have |just )*(?:received|got|bought)\s+(\d.+?)(?:\s+(?:from|van)\s+(.+?))?(?:\s+(?:at|for|@)\s+(?:n\$\s*)?([\d.,]+)\s*(?:each|elk))?$/i); if(!m || (!m[2] && !/^(?:(?:i|we) )?(?:have |just )*received/i.test(t))) return null;
  var tailCost = m[2] && !m[3] ? m[2].match(/\s+(?:at|for|@)\s+(?:n\$\s*)?([\d.,]+)\s*(?:each|elk)?$/i) : null, supT = tailCost ? m[2].slice(0, tailCost.index) : m[2], cost = m[3] || (tailCost && tailCost[1]);
  if(m[2] && (paCustomerIn(m[2]) || /^\d+(?:\.\d+)?$/.test(m[1].trim()))) return null;
  var f = brItems(m[1]); if(!f.items.length) return f.bad.length ? brBad(f.bad) : null; if(f.bad.length) return brBad(f.bad);
  var sup = supT ? paSupplierIn(supT) : null, lines = f.items.map(function(x){ var q = Number(x.p.stockQty) || 0; return x.p.name + ': ' + q + ' now, ' + brQ(q + x.qty) + ' after'; });
  f.items.forEach(function(x){ var c = isFinite(x.cost) ? x.cost : cost ? brNum(cost) : NaN; if(isFinite(c) && brR(c) !== brR(x.p.costPrice)) lines.push(x.p.name + ': you say ' + fmtMoney(c) + ' each, the saved cost is ' + fmtMoney(x.p.costPrice) + '. Change it on the product if this is the new cost.'); });
  lines.push('This adds the goods only' + (supT ? '. For what you owe ' + (sup ? sup.name : supT) + ', add the supplier invoice.' : '.'));
  return { text:'Add ' + f.items.map(function(x){ return x.qty + ' x ' + x.p.name; }).join(' and ') + ' to your stock?', lines:lines, confirmLabel:'Add to stock', confirm:function(){
    f.items.forEach(function(x){ var p = (State.products || []).find(function(y){ return y.id === x.p.id; }) || x.p; recordStockMove('manual', x.qty, x.qty * (p.costPrice || 0), x.qty * (p.sellPrice || 0), 'Received ' + p.name + (sup ? ' from ' + sup.name : '')); refs.products.doc(p.id).update({ stockQty:brR((Number(p.stockQty) || 0) + x.qty), updatedAt:new Date().toISOString() }); logAudit('update', 'product', p.id, 'Blaze added ' + x.qty + ' received stock to ' + p.name); });
    syncNowSafe(); return 'Stock updated.'; } };
}
function brLeave(t){
  var m = t.match(/^(?:please )?(?:book|put|give|record|add)\s+(.+?)\s+(?:on\s+|for\s+)?(?:(annual|sick|family|unpaid)\s+)?leave\b\s*(.*)$/i) || t.match(/^(?:please )?(?:book|record|add|put)\s+(?:(annual|sick|family|unpaid)\s+)?leave\s+(?:for|vir)\s+([a-z]+)\s*(.*)$/i), sick = !m && t.match(/^([a-z]+(?: [a-z]+)?)\s+(?:is|called in)\s+(?:off )?sick\b\s*(.*)$/i); if(!m && !sick) return null;
  var isB = m && /^(?:annual|sick|family|unpaid)?$/i.test(m[1] || ''), u = agentFindUser(sick ? sick[1] : isB ? m[2] : m[1]), type = sick ? 'sick' : String((isB ? m[1] : m[2]) || 'annual').toLowerCase(), rest = (sick ? sick[2] : m[3]) || '';
  if(!u) return sick ? null : { text:'I could not find that employee. Check the name under Employee tracking.' };
  var pts = rest.split(/\s+(?:to|till|until|through|tot)\s+/i), a = brDate(pts[0], true) || (sick ? brDate('today') : null), b = pts[1] ? brDate(pts[1], true) : null; if(!b && pts[1] && a && /^\d{1,2}$/.test(pts[1].trim())){ var bd = new Date(a.d.getFullYear(), a.d.getMonth(), +pts[1]); b = { key:todayKey(bd), label:bd.toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' }) }; }
  if(!a) return { text:'From which day to which day? For example: book ' + u.name + ' leave from 5 January to 9 January.' }; b = b || a; if(b.key < a.key) return { text:'The last day is before the first day. Please check the dates.' };
  return paFormJob(paAgent('hr'), { say:'opening the leave form for ' + u.name + ' and filling it in.', lines:['Type: ' + DP_LEAVE_TYPES[type], 'From: ' + a.label, 'To: ' + b.label], open:function(){ openLeaveForm(u.id, { from:a.key, to:b.key, type:type }); }, button:'lfSave', buttonName:'Save', confirmLabel:'Save the leave', done:'I pressed Save for the leave of ' + u.name + '.' });
}
/* sentences that mean a command Pesa already knows: returns the command in the known words */
function brSay(t){
  var m, p;
  if((m = t.match(/^(.+?)\s+(?:took|bought|has taken|got|het)\s+(\d.+?)\s+(?:on|op)\s+(?:credit|account|skuld|his account|her account|their account|tick)$/i)) && paCustomerIn(m[1])) return 'sell ' + m[2] + ' to ' + paCustomerIn(m[1]).name + ' on account';
  if((m = t.match(new RegExp('^(.+?)\\s+(?:gave|gives|sent|transferred|handed)\\s+(?:me |us )?' + BR_AMT + '\\b(.*)$', 'i'))) && paCustomerIn(m[1]) && !/^\s*[a-z]+s?\b/i.test(m[3].replace(/^\s*(?:on|for|towards|by|in|cash|eft|card|bank|dollars?|of)\b.*/i, ''))) return paCustomerIn(m[1]).name + ' paid ' + brNum(m[2]) + (/\b(eft|bank|transfer)\b/i.test(t) || /sent|transferred/i.test(t) ? ' by eft' : /\bcard\b/i.test(t) ? ' by card' : '');
  if((m = t.match(new RegExp('^(.+?)\\s+paid (?:me |us )?back\\s+' + BR_AMT + '(.*)$', 'i'))) && paCustomerIn(m[1])) return paCustomerIn(m[1]).name + ' paid ' + brNum(m[2]) + (/\b(eft|bank|transfer)\b/i.test(t) ? ' by eft' : /\bcard\b/i.test(t) ? ' by card' : '');
  if((m = t.match(new RegExp('^(?:i |we )?(?:got|received|collected)\\s+(?:a payment of )?' + BR_AMT + '\\s+(?:from|van)\\s+(.+)$', 'i'))) && paCustomerIn(m[2])) return paCustomerIn(m[2]).name + ' paid ' + brNum(m[1]) + (/\b(eft|bank|transfer)\b/i.test(t) ? ' by eft' : /\bcard\b/i.test(t) ? ' by card' : '');
  var why = '(broke|broken|expired|spoiled|rotten|sour|went off|gone off|damaged|stolen|missing|went missing|fell|burst|leaked|bad)';
  var W = function(w){ return /expir|spoil|rotten|sour|off|bad/i.test(w) ? 'expired' : /stolen|missing/i.test(w) ? 'stolen' : 'broken'; };
  if((m = t.match(new RegExp('^(\\d+)\\s+(?:x )?(.+?)\\s+(?:(?:is|are|was|were|has|have|got|been|just|went) )*' + why + '\\b.*$', 'i'))) && (p = brPick(m[2]))) return 'record wastage ' + m[1] + ' ' + p.name + ' ' + W(m[3]);
  if((m = t.match(new RegExp('^(?:the |my )?(.+?)\\s+(?:(?:is|are|was|were|has|have|got) )*' + why + '\\b[\\s,.]*(?:and |so |please )*(?:take|remove|write|throw)\\s*(?:off|out|away)?\\s*(\\d+)\\b.*$', 'i'))) && (p = brPick(m[1]))) return 'record wastage ' + m[3] + ' ' + p.name + ' ' + W(m[2]);
  if((m = t.match(new RegExp('^(?:put|set|change|raise|lower|increase|drop|bring|take)\\s+(?:the )?(?:selling )?price (?:of|for)\\s+(.+?)\\s+(?:up |down |back )?to\\s+' + BR_AMT + '$', 'i')) || t.match(new RegExp('^(?:put|raise|lower|increase|drop)\\s+(?:the )?(.+?) price\\s+(?:up |down )?to\\s+' + BR_AMT + '$', 'i'))) && (p = brPick(m[1]))) return 'change the price of ' + p.name + ' to ' + brNum(m[2]);
  if((m = t.match(new RegExp('^(increase|raise|put up|lift|lower|decrease|reduce|drop|cut)\\s+(?:the )?(?:price of |prices of |price for )?(.+?)(?: price| prices)?\\s+by\\s+(?:n\\$\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(%|percent|per cent)?$', 'i'))) && !/\b(?:all|every|everything|prices|products)\b/i.test(m[2]) && /price/i.test(t) && (p = brPick(m[2]))){
    var up = /^(?:increase|raise|put up|lift)/i.test(m[1]) ? 1 : -1, n = brNum(m[3]), np = brR(m[4] ? p.sellPrice * (1 + up * n / 100) : Number(p.sellPrice) + up * n); return np > 0 ? 'change the price of ' + p.name + ' to ' + np : '';
  }
  return '';
}
function bzFill(text){
  var t = brNorm(text); if(t.length < 6 || t.length > 400 || BR_ASK.test(t) || /\?\s*$/.test(String(text).trim())) return null;
  if(/^(?:i|we) have (?!a new|an? new|bought|paid|just|spent|received)/i.test(t)) return null;
  return brCustomer(t) || brProduct(t) || brOrder(t) || brLeave(t) || brReceive(t) || brExpense(t) || null;
}

/* ---- reasoning ---- */
var BR_SRC = 'Worked out from your own records in Pesa.';
function brSpan(a, b){ var L = dgSales(dgDay(a), dgDay(b)), by = {}; L.forEach(function(s){ dpSaleLines(s).forEach(function(l){ var k = l.it.productId || l.it.name, r = by[k] || (by[k] = { key:k, name:l.it.name, qty:0, rev:0, profit:0 }); r.qty += l.qty; r.rev += l.gross; r.profit += l.profit; }); }); var days = {}; L.forEach(function(s){ days[todayKey(new Date(s.createdAt))] = 1; }); return { n:L.length, t:dgSum(L), by:by, days:Object.keys(days).length }; }
function brFin(){ return dpFinSummary(todayKey(dgDay(-29)), todayKey()); }
function brUnit(p){ var net = dpNetPrice(p, Number(p.sellPrice) || 0), c = Number(p.costPrice) || 0; return { net:net, c:c, m:net - c, pct:net > 0 ? (net - c) / net * 100 : 0 }; }
function brRows(){ var v = smartVelocity(30); return bzeCounted().map(function(p){ var x = v[p.id] || v[p.name] || { qty:0, revenue:0, profit:0 }, u = brUnit(p); return { p:p, qty:x.qty, rev:x.revenue, profit:x.profit, u:u, day:x.qty / 30, stock:Number(p.stockQty) || 0 }; }); }
function brRow(p){ return brRows().filter(function(r){ return r.p.id === p.id; })[0] || { p:p, qty:0, rev:0, profit:0, u:brUnit(p), day:0, stock:Number(p.stockQty) || 0 }; }
function brAns(text, lines, more){ return Object.assign({ text:text, lines:lines.filter(Boolean).concat([BR_SRC]) }, more || {}); }
function brDown(q){
  var mon = /month|maand/.test(q), k = mon ? 30 : 7, w = 'the last ' + k + ' days', A = brSpan(-(k - 1), 1), B = brSpan(-(2 * k - 1), -(k - 1));
  if(!B.n) return { text:'I cannot compare yet: there are no sales in the ' + k + ' days before. Ask me again when Pesa has seen more days.' };
  if(A.t >= B.t) return brAns('Your sales are not down. ' + w.charAt(0).toUpperCase() + w.slice(1) + ' made ' + fmtMoney(A.t) + ', against ' + fmtMoney(B.t) + ' before that.', ['Sales made: ' + A.n + ' now, ' + B.n + ' before.', 'If it feels slow, your profit may be the problem. Ask me: why is my profit low']);
  var d = B.t - A.t, aa = A.n ? A.t / A.n : 0, ab = B.t / B.n, lessN = (B.n - A.n) * ab, lessA = d - lessN, L = ['Down ' + fmtMoney(d) + ' (' + Math.round(d / B.t * 100) + '%): ' + fmtMoney(A.t) + ' now, ' + fmtMoney(B.t) + ' before.'];
  var main = A.n === B.n ? 'The number of sales is the same, but each one is smaller.' : lessN >= d * 0.6 ? 'The main reason: fewer sales.' : lessA >= d * 0.6 ? 'The main reason: people buy less each time.' : 'Two reasons: fewer sales, and each one is smaller.';
  L.push('Number of sales: ' + A.n + ' now, ' + B.n + ' before. Average sale: ' + fmtMoney(aa) + ' now, ' + fmtMoney(ab) + ' before.');
  var gone = Object.keys(B.by).map(function(x){ var b = B.by[x], a = A.by[x] || { rev:0, qty:0 }; return { k:x, name:b.name, d:b.rev - a.rev, q0:b.qty, q1:a.qty }; }).filter(function(x){ return x.d > 0; }).sort(function(x, y){ return y.d - x.d; }).slice(0, 3);
  gone.forEach(function(x){ var p = (State.products || []).find(function(y){ return y.id === x.k; }), out = p && p.stockQty != null && Number(p.stockQty) <= 0; L.push(x.name + ': ' + brQ(x.q1) + ' sold now, ' + brQ(x.q0) + ' before, ' + fmtMoney(x.d) + ' less' + (out ? '. It is finished, so you cannot sell it' : p && bzeIsLow(p) ? '. It is low, only ' + brQ(p.stockQty) + ' left' : '') + '.'); });
  if(A.days < B.days) L.push('You had sales on ' + A.days + ' days, against ' + B.days + ' days before. Were you closed?');
  var short = gone.map(function(x){ return (State.products || []).find(function(y){ return y.id === x.k; }); }).filter(function(p){ return p && p.stockQty != null && bzeIsLow(p); });
  L.push('What I would do first: ' + (short.length ? 'restock ' + short.map(function(p){ return p.name; }).join(' and ') + '.' : gone[0] ? 'look at ' + gone[0].name + ' first: check that it is on the shelf and that the price is right.' : 'ask your regular customers what they could not find.'));
  return brAns(main, L);
}
function brProfit(){
  var F = brFin(); if(!F.salesCount) return { text:'There are no sales in the last 30 days, so I cannot judge your profit yet.' };
  var gp = brPct(F.gross, F.revenue), top = Object.keys(F.cats).filter(function(c){ return c !== 'Stock purchase'; }).map(function(c){ return [c, F.cats[c]]; }).sort(function(a, b){ return b[1] - a[1]; })[0], rows = brRows().filter(function(r){ return r.qty > 0; }), thin = rows.filter(function(r){ return r.u.c > 0 && r.u.pct < 15; }).sort(function(a, b){ return b.rev - a.rev; }).slice(0, 3), noc = rows.filter(function(r){ return !(r.u.c > 0); });
  var L = ['Sales' + (F.vat ? ' without VAT' : '') + ': ' + fmtMoney(F.revenue), 'What the goods cost you: ' + fmtMoney(F.cost) + ', so ' + fmtMoney(F.gross) + ' is left (' + gp + '%).', 'Running costs: ' + fmtMoney(F.expenses) + (top ? '. The biggest is ' + top[0] + ', ' + fmtMoney(top[1]) : '') + '.', 'Left for you: ' + fmtMoney(F.net) + ' (' + F.margin + '% of sales).'];
  thin.forEach(function(r){ L.push(r.u.m < 0 ? 'You lose ' + fmtMoney(-r.u.m) + ' on every ' + r.p.name + '.' : r.p.name + ' earns you only ' + fmtMoney(r.u.m) + ' each (' + brQ(r.u.pct) + '%).'); });
  if(noc.length) L.push('Careful: ' + noc.length + ' ' + bzeN(noc.length, 'product') + ' you sold ' + (noc.length === 1 ? 'has' : 'have') + ' no cost saved, so your real profit is lower than this.');
  var run = brPct(F.expenses, F.gross), t = F.net < 0 ? 'You are losing money: ' + fmtMoney(-F.net) + ' in the last 30 days.' : run > 60 ? 'Running costs take most of what you earn: ' + run + '% of your gross profit in the last 30 days.' : gp < 20 ? 'Your goods leave you little: only ' + gp + '% after what they cost you.' : 'You made ' + fmtMoney(F.net) + ' in the last 30 days, which is ' + F.margin + '% of your sales.';
  L.push('What I would do first: ' + (thin.length ? 'look at the price of ' + thin[0].p.name + '. Ask me: should I raise the price of ' + thin[0].p.name : run > 60 ? 'look at your ' + (top ? top[0].toLowerCase() : 'biggest') + ' cost.' : 'sell more of what earns you most. Ask me: which product makes me the most money'));
  return brAns(t, L);
}
function brRank(q){
  var rows = brRows().filter(function(r){ return r.qty > 0; }); if(!rows.length) return { text:'Nothing was sold in the last 30 days, so I cannot rank your products yet.' };
  if(/margin|percent|markup/.test(q)){ var low = /low|worst|bad|small|least|laagste/.test(q), r2 = rows.filter(function(r){ return r.u.c > 0; }).sort(function(a, b){ return low ? a.u.pct - b.u.pct : b.u.pct - a.u.pct; }).slice(0, 5); if(!r2.length) return { text:'No product you sold has a cost saved, so I cannot work out a margin. Fill in the cost on Stock.' };
    return brAns(r2[0].p.name + ' has the ' + (low ? 'lowest' : 'highest') + ' margin: ' + brQ(r2[0].u.pct) + '%.', r2.map(function(r){ return r.p.name + ': ' + brQ(r.u.pct) + '%, ' + fmtMoney(r.u.m) + ' each'; })); }
  var worst = /least|worst|smallest|minste/.test(q); rows.sort(function(a, b){ return worst ? a.profit - b.profit : b.profit - a.profit; }); var tot = brRows().reduce(function(a, r){ return a + r.profit; }, 0), h = rows[0];
  return brAns(h.p.name + ' makes you the ' + (worst ? 'least' : 'most') + ' money: ' + fmtMoney(h.profit) + ' profit in the last 30 days' + (tot > 0 && !worst ? ', ' + Math.round(h.profit / tot * 100) + '% of your gross profit' : '') + '.', rows.slice(0, 5).map(function(r){ return r.p.name + ': ' + fmtMoney(r.profit) + ' profit from ' + brQ(r.qty) + ' sold'; }).concat([!worst && bzeIsLow(h.p) ? 'Careful: ' + h.p.name + ' is ' + (h.stock > 0 ? 'low, only ' + brQ(h.stock) + ' left.' : 'finished.') : '']));
}
function brPrice(p, np, word){
  var r = brRow(p), u = r.u, o = Number(p.sellPrice) || 0, m1 = dpNetPrice(p, np) - u.c, pct = o ? (np - o) / o * 100 : 0; if(!(np > 0) || !o) return null;
  if(!r.qty) return { text:p.name + ' had no sales in the last 30 days, so I cannot judge a new price. At ' + fmtMoney(np) + ' you would earn ' + fmtMoney(m1) + ' on each one.' };
  var L = ['Now: ' + fmtMoney(o) + ', you ' + (u.m < 0 ? 'lose ' + fmtMoney(-u.m) : 'earn ' + fmtMoney(u.m)) + ' on each one. ' + brQ(r.qty) + ' sold in 30 days' + (u.m > 0 ? ' makes ' + fmtMoney(u.m * r.qty) : '') + '.', 'At ' + fmtMoney(np) + ': you ' + (m1 < 0 ? 'lose ' + fmtMoney(-m1) + ' on each one.' : 'earn ' + fmtMoney(m1) + ' each. The same sales make ' + fmtMoney(m1 * r.qty) + '.')], t, diff = (m1 - u.m) * r.qty;
  if(!(u.c > 0)) L.push('No cost is saved for it, so these profits are too high. Fill in the cost first.');
  if(np > o){ var keep = m1 > 0 && u.m > 0 ? u.m / m1 : 0; if(keep) L.push('You can lose up to ' + Math.floor((1 - keep) * 100) + '% of the buyers and still earn as much as now: ' + Math.ceil(r.qty * keep) + ' sales instead of ' + brQ(r.qty) + '.'); t = (word || 'At ' + fmtMoney(np)) + ' you would make ' + fmtMoney(diff) + ' more a month, if people keep buying the same.'; }
  else if(m1 <= 0) t = 'No. At ' + fmtMoney(np) + ' you ' + (m1 < 0 ? 'lose ' + fmtMoney(-m1) : 'earn nothing') + ' on each ' + p.name + '.';
  else { var need = Math.ceil(r.qty * u.m / m1 - 1e-9); t = 'You would earn ' + fmtMoney(-diff) + ' less a month, unless you sell more.'; L.push('To earn the same you must sell ' + need + ' a month instead of ' + brQ(r.qty) + ', which is ' + Math.round((need / r.qty - 1) * 100) + '% more.'); }
  L.push('I cannot know how your customers will react. Try it for two weeks and ask me again.'); if(np > o) L.push('To do it, say: change the price of ' + p.name + ' to ' + np); return brAns(t, L);
}
function brRaise(p){
  var r = brRow(p), u = r.u, o = Number(p.sellPrice) || 0; if(!(u.c > 0)) return { text:'No cost is saved for ' + p.name + ', so I cannot say. Fill in the cost on Stock and ask me again.', page:'tab-stock', label:'Open Stock' };
  var want = u.pct < 20 ? u.c / 0.8 * (o / u.net) : o * 1.05, np = Math.max(o + 0.5, Math.ceil(want * 2 - 1e-9) / 2), a = brPrice(p, np, 'At ' + fmtMoney(np)); if(!a) return null;
  var t = u.m <= 0 ? 'Yes. You lose money on ' + p.name + ' now.' : u.pct < 20 ? 'I think so. ' + p.name + ' earns you only ' + brQ(u.pct) + '%, which is thin.' : 'There is no pressing need. ' + p.name + ' already earns you ' + brQ(u.pct) + '%.'; a.lines = [a.text].concat(a.lines); a.text = t; return a;
}
function brLast(p){
  var r = brRow(p), w = brSpan(-6, 1).by[p.id], d7 = w ? w.qty / 7 : 0, day = r.day; if(p.stockQty == null) return { text:p.name + ' has no stock count, so I cannot tell when it runs out.' }; if(r.stock <= 0) return { text:p.name + ' is already finished.' + (day > 0 ? ' You sold about ' + brQ(day) + ' a day.' : '') };
  if(!day) return { text:'You have ' + brQ(r.stock) + ' ' + p.name + ' and sold none in the last 30 days, so it will last a long time.' };
  var n = Math.floor(r.stock / day), on = new Date(Date.now() + n * 864e5).toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' }), need = Math.max(0, Math.ceil(day * 14 - r.stock));
  return brAns(n < 1 ? p.name + ' may run out today.' : p.name + ' should last about ' + n + ' more ' + bzeN(n, 'day') + ', until around ' + on + '.', [brQ(r.stock) + ' in stock. You sell about ' + brQ(day) + ' a day (last 30 days).', d7 && Math.abs(d7 - day) / day > 0.25 ? 'The last 7 days it was ' + brQ(d7) + ' a day, so it can go ' + (d7 > day ? 'faster' : 'slower') + '.' : '', need ? 'To have enough for 2 weeks, order ' + need + '.' : 'You have enough for 2 weeks.']);
}
function brOrderQty(p, q){
  var k = /month/.test(q) ? 30 : /two weeks|2 weeks/.test(q) ? 14 : 7, r = brRow(p); if(!r.day) return { text:p.name + ' had no sales in the last 30 days, so I would not order any now.' };
  var use = Math.ceil(r.day * k - 1e-9), need = Math.max(0, use - Math.max(0, r.stock)), c = r.u.c; return brAns(need ? 'Order about ' + need + ' ' + p.name + ' for the next ' + k + ' days.' : 'You do not need to order ' + p.name + ' for the next ' + k + ' days.', ['You sell about ' + brQ(r.day) + ' a day, so ' + k + ' days need ' + use + '. You have ' + brQ(r.stock) + '.', need && c ? 'That costs about ' + fmtMoney(need * c) + '.' : '', need ? 'For a safety margin of one more day, make it ' + Math.ceil(need + r.day) + '.' : '']);
}
function brAfford(amt, what){
  var F = brFin(), by = F.by, cash = (by.cash || 0) + (by.card || 0) + (by.wallet || 0), left = F.net; if(!F.salesCount) return { text:'There are no sales in the last 30 days, so I cannot judge that yet.' }; var day = left / 30;
  var t = left <= 0 ? 'I would be careful. The shop made no profit in the last 30 days, so ' + fmtMoney(amt) + ' would come out of your own money or your stock money.' : amt <= left ? 'It looks possible: ' + fmtMoney(amt) + ' is less than the ' + fmtMoney(left) + ' the shop made in the last 30 days.' : 'I would be careful: ' + fmtMoney(amt) + ' is more than the ' + fmtMoney(left) + ' the shop made in the last 30 days.', al = what && F.cats[what];
  return brAns(t, ['Profit in the last 30 days, after goods and running costs: ' + fmtMoney(left) + '.', left > 0 ? 'At that pace it takes about ' + Math.ceil(amt / day) + ' days to earn ' + fmtMoney(amt) + '.' : '', al ? 'You already paid ' + fmtMoney(al) + ' for ' + what + ' in those 30 days. That is counted above.' : '', F.receivables ? 'Customers still owe you ' + fmtMoney(F.receivables) + '. Collecting that helps.' : '', F.payables ? 'You owe suppliers ' + fmtMoney(F.payables) + '. Pay those first.' : '', 'I cannot see your bank balance or cash box, so check that you really have the money.']);
}
function brChase(){
  var l = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }).map(function(c){ return { c:c, d:customerDaysLate(c) }; }).sort(function(a, b){ return b.c.balance * (1 + b.d / 30) - a.c.balance * (1 + a.d / 30); }); if(!l.length) return { text:'Nobody owes you anything right now.' }; var h = l[0], tot = l.reduce(function(a, x){ return a + Number(x.c.balance); }, 0);
  return brAns('Start with ' + h.c.name + ': ' + fmtMoney(h.c.balance) + (h.d > 0 ? ', ' + h.d + ' days since the last payment' : '') + (l.length > 1 ? '. That is ' + Math.round(h.c.balance / tot * 100) + '% of what people owe you' : '') + '.', l.slice(0, 5).map(function(x, i){ return (i + 1) + '. ' + x.c.name + ': ' + fmtMoney(x.c.balance) + (x.d > 0 ? ', ' + x.d + ' days' : ''); }).concat(['I put the biggest and oldest debts first. To write to them, say: chase debtors']));
}
function brGood(c){
  var b = dmCustSales(90)[c.id], owe = Number(c.balance) || 0, d = customerDaysLate(c), L = [b && b.n ? 'Bought ' + fmtMoney(b.total) + ' in ' + b.n + ' ' + bzeN(b.n, 'sale') + ' in the last 90 days.' : 'No sales are linked to ' + c.name + ' in the last 90 days.', owe > 0 ? 'Owes you ' + fmtMoney(owe) + (d > 0 ? ', ' + d + ' days since the last payment.' : '.') : 'Owes you nothing.']; if(c.creditLimit > 0) L.push('Credit limit: ' + fmtMoney(c.creditLimit) + (owe > c.creditLimit ? '. Over the limit.' : '.'));
  var bad = owe > 0 && d >= CREDIT_LATE_DAYS; return brAns(bad ? 'Be careful with more credit for ' + c.name + ' until something is paid.' : b && b.n ? c.name + ' buys from you' + (owe > 0 ? ' and is not late.' : ' and owes nothing.') : 'I have too little to judge ' + c.name + ' by.', L);
}
function brSpend(w, q){
  var n = new Date(), a0 = new Date(n.getFullYear(), n.getMonth(), 1), b0 = new Date(n.getFullYear(), n.getMonth() - 1, 1), endB = new Date(n.getFullYear(), n.getMonth() - 1, Math.min(n.getDate(), new Date(n.getFullYear(), n.getMonth(), 0).getDate()) + 1), cat = brCat(w), lw = brLow(w), hit = function(e){ return brLow(e.note).indexOf(lw) >= 0 || brLow(e.category).indexOf(lw) >= 0 || (cat !== 'Other' && cat !== 'Stock purchase' && e.category === cat); };
  var sum = function(a, b){ return (State.expenses || []).filter(function(e){ var t = new Date(e.createdAt); return t >= a && t < b && hit(e); }).reduce(function(x, e){ return x + (Number(e.amount) || 0); }, 0); }, x = sum(a0, new Date(n.getTime() + 864e5)), y = sum(b0, a0), z = sum(b0, endB);
  if(!x && !y) return { text:'I found no expenses for ' + w + ' this month or last month.' }; return brAns('You spent ' + fmtMoney(x) + ' on ' + w + ' this month so far, and ' + fmtMoney(y) + ' in the whole of last month.', ['Up to the same day last month it was ' + fmtMoney(z) + '.', x > z ? 'That is ' + fmtMoney(x - z) + ' more' + (z ? ' (' + Math.round((x / z - 1) * 100) + '%)' : '') + '.' : x < z ? 'That is ' + fmtMoney(z - x) + ' less.' : 'That is the same.']);
}
function brKeep(p){
  var r = brRow(p), tied = Math.max(0, r.stock) * r.u.c; if(!r.qty) return brAns('I would not buy more ' + p.name + '. None were sold in the last 30 days.', [brQ(r.stock) + ' in stock' + (tied ? ' holds ' + fmtMoney(tied) + ' of your money.' : '.'), r.u.m > 0 ? 'To clear it, you can lower the price to ' + fmtMoney(brR(p.sellPrice * 0.8)) + (dpNetPrice(p, p.sellPrice * 0.8) > r.u.c ? ' and still earn something.' : ', which is at or below cost.') : '', 'If people ask for it at certain times of the year, keep a few.']);
  var days = r.day ? Math.round(r.stock / r.day) : 0; return brAns((r.profit > 0 ? 'Yes, ' + p.name + ' earns its place' : 'Not as it is now: ' + p.name + ' earns you nothing') + (days > 90 ? ', but you have too much of it.' : '.'), [brQ(r.qty) + ' sold in 30 days, ' + fmtMoney(r.profit) + ' profit.', brQ(r.stock) + ' in stock, enough for about ' + days + ' days' + (tied ? ', holding ' + fmtMoney(tied) + ' of your money' : '') + '.', days > 90 ? 'Do not buy more until it is nearly sold.' : '']);
}
function brMore(){
  var v = smartVelocity(30), rows = brRows(), acts = [];
  rows.filter(function(r){ return r.stock <= 0 && r.qty > 0; }).forEach(function(r){ acts.push({ v:r.profit, s:'Restock ' + r.p.name + '. It is finished, and it made ' + fmtMoney(r.profit) + ' profit in the last 30 days.' }); });
  rows.filter(function(r){ return r.stock > 0 && r.day > 0 && r.stock / r.day < 5; }).forEach(function(r){ acts.push({ v:r.profit * 0.9, s:'Order ' + r.p.name + ' now. ' + brQ(r.stock) + ' left, about ' + Math.floor(r.stock / r.day) + ' days. It made ' + fmtMoney(r.profit) + ' profit in the last 30 days.' }); });
  rows.filter(function(r){ return r.qty > 0 && r.u.c > 0 && r.u.pct < 15; }).forEach(function(r){ var np = Math.ceil(r.u.c / 0.8 * (r.p.sellPrice / (r.u.net || 1)) * 2 - 1e-9) / 2, g = (dpNetPrice(r.p, np) - r.u.net) * r.qty; if(g > 0) acts.push({ v:g, s:'Look at the price of ' + r.p.name + '. ' + (r.u.m < 0 ? 'You lose ' + fmtMoney(-r.u.m) : 'You earn only ' + fmtMoney(r.u.m)) + ' on each one. At ' + fmtMoney(np) + ' it is about ' + fmtMoney(g) + ' more a month, if people keep buying.' }); });
  var late = lateCustomers(); if(late.length){ var o = late.reduce(function(a, c){ return a + Number(c.balance); }, 0); acts.push({ v:o, s:'Collect what is late: ' + late.length + ' ' + bzeN(late.length, 'customer') + ' ' + (late.length === 1 ? 'owes' : 'owe') + ' ' + fmtMoney(o) + '. Start with ' + late[0].name + '.' }); }
  var dead = rows.filter(function(r){ return !r.qty && r.stock > 0 && r.u.c > 0 && (Date.now() - new Date(r.p.createdAt || 0).getTime()) > 30 * 864e5; }), tied = dead.reduce(function(a, r){ return a + r.stock * r.u.c; }, 0); if(tied) acts.push({ v:tied * 0.5, s:'Sell off what stands still: ' + dead.slice(0, 3).map(function(r){ return r.p.name; }).join(', ') + '. It holds ' + fmtMoney(tied) + ' of your money.' });
  if(!acts.length){ var best = rows.filter(function(r){ return r.profit > 0; }).sort(function(a, b){ return b.profit - a.profit; })[0]; return best ? brAns('Nothing is going wrong that I can see. To grow, sell more of what earns you most: ' + best.p.name + '.', ['It made ' + fmtMoney(best.profit) + ' profit in the last 30 days. Put it where people see it first.']) : { text:'I need some sales first. Ask me again after a week or two of trading.' }; }
  acts.sort(function(a, b){ return b.v - a.v; }); return brAns('These help most, the biggest first:', acts.slice(0, 5).map(function(x, i){ return (i + 1) + '. ' + x.s; }));
}
function brSpendMuch(){
  var F = brFin(), P = dpFinSummary(todayKey(dgDay(-59)), todayKey(dgDay(-30))); if(!F.salesCount) return { text:'There are no sales in the last 30 days to compare your costs with.' }; var s = brPct(F.expenses, F.gross), k = Object.keys(F.cats).filter(function(c){ return c !== 'Stock purchase'; }).sort(function(a, b){ return F.cats[b] - F.cats[a]; }).slice(0, 3);
  return brAns(F.expenses > F.gross ? 'Yes. Your running costs are more than what your goods earn you.' : s > 60 ? 'It is high. Running costs take ' + s + '% of what your goods earn you.' : 'It looks under control. Running costs take ' + s + '% of what your goods earn you.', ['Running costs, last 30 days: ' + fmtMoney(F.expenses) + '. Gross profit: ' + fmtMoney(F.gross) + '.', P.expenses ? 'The 30 days before: ' + fmtMoney(P.expenses) + ' in running costs.' : ''].concat(k.map(function(c){ return c + ': ' + fmtMoney(F.cats[c]); })));
}
var _brTopic = null;
function bzReason(text, again){
  var q = brLow(brNorm(text)), m, p, c, n; if(q.length < 4 || q.length > 220) return null;
  if(!again && _brTopic && Date.now() - _brTopic.at < 300000 && (m = q.match(/^(?:and |en )?(?:what about|how about|and|en|wat van)\s+(?:the |my )?(.+)$/)) && (p = brPick(m[1]))){ var r0 = bzReason(_brTopic.q.replace('{p}', p.name), true); if(r0) return r0; }
  var P = function(name, back){ var x = brPick(String(name).replace(/^(?:my|the|our|more)\s+/, '')); if(x){ if(!again) _brTopic = { q:back, at:Date.now() }; return x; } return null; }, W = function(name){ return brWhich(String(name).replace(/^(?:my|the|our|more)\s+/, '')); };
  if(/^(?:why|hoekom|waarom|what is the reason|what caused|wat is die rede)\b/.test(q)){
    if(/\b(?:profit|wins|losing money|no money left|making (?:no|so little|less) money)\b/.test(q)) return brProfit();
    if(/\b(?:sales?|sell|selling|business|shop|less|slow|quiet|verkope|verkoop|besigheid|turnover|takings)\b/.test(q) && /\b(?:down|low|lower|less|slow|quiet|drop\w*|fall\w*|fewer|bad|minder|laag|stil)\b/.test(q)) return brDown(q);
  }
  if(/^am i losing money\b|^am i making a loss\b|^verloor ek geld\b/.test(q)){ var lo = brFin(), ps = brProfit(); if(lo.salesCount) ps.text = lo.net < 0 ? 'Yes. You lost ' + fmtMoney(-lo.net) + ' in the last 30 days.' : 'No. You made ' + fmtMoney(lo.net) + ' in the last 30 days, after goods and running costs.'; return ps; }
  if(/^(?:which|what|watter) (?:product|item|thing|produk)s? (?:makes?|earns?|brings?|gives?|maak)(?: me| us| my| in)* (?:the )?(?:most|best|least|meeste|minste) ?(?:money|profit|geld|wins)?$|^(?:which|what|watter) (?:is |are )?(?:my |the )?(?:products?|items?|produkte?)?(?: ?is| are| has| have| het)?(?: ?my| the| die)? ?(?:most|least|laagste|hoogste|lowest|highest|best|worst|smallest|biggest) ?(?:profitable|profit|margins?|marge)?(?: products?| items?)?$/.test(q) && /profit|margin|marge|money|geld|wins|earn|make/.test(q)) return brRank(q);
  if((m = q.match(new RegExp('^(?:what )?(?:if|happens if|will happen if)?\\s*(?:i|we)? ?(?:sell|sold|price|charge|put|make)\\s+(?:the price of )?(.+?)\\s+(?:at|for|to|on)\\s+' + BR_AMT + '(?: each)?(?:\\s*,?\\s*(?:how much|what|will|do|would|instead).*)?$'))) && /^(?:what )?(?:if|happens|will)/.test(q) && (p = P(m[1], q.replace(m[1], '{p}')))) return brPrice(p, brNum(m[2]));
  if((m = q.match(new RegExp('^(?:what )?(?:if|happens if) (?:i|we) (?:charge|ask|take) ' + BR_AMT + ' (?:for|on) (.+?)(?:,? (?:what|how much|will|do).*)?$'))) && (p = P(m[2], q.replace(m[2], '{p}')))) return brPrice(p, brNum(m[1]));
  if((m = q.match(/^(?:what (?:if|happens if) |if )(?:i |we )?(?:give|gave|offer|do|take) (?:a |an )?(\d+(?:[.,]\d+)?) ?(?:%|percent|per cent) (?:discount|off|korting) (?:on|for|off)? ?(.+?)(?:,? (?:what|how much).*)?$/)) && (p = P(m[2], q.replace(m[2], '{p}')))) return brPrice(p, brR(p.sellPrice * (1 - brNum(m[1]) / 100)));
  if((m = q.match(/^(?:should|must|can|moet|kan) (?:i|we|ek|ons) (?:raise|increase|put up|lift|change|verhoog|lower|drop|cut)\s+(?:the |my )?(?:price (?:of|for|on) )?(.+?)(?:(?:'s)? price)?$/)) && (p = P(m[1], q.replace(m[1], '{p}')))) return /\b(?:lower|drop|cut)\b/.test(q) ? brPrice(p, brR(p.sellPrice * 0.95)) : brRaise(p);
  if((m = q.match(/^(?:for )?how (?:many days|long) (?:will|does|can|would) (?:my |the |our )?(.+?) (?:last|keep|be enough)(?: me| us)?$/) || q.match(/^when (?:will|does|do|would) (?:i |we |my |the |our )*(?:run out of )?(.+?)(?: (?:run out|finish|be finished|be out|sell out))?$/) || q.match(/^(?:hoe lank|hoeveel dae) (?:sal|hou) (?:my |die )?(.+?)(?: (?:hou|nog hou|nog))?$/)) && /last|run|finish|enough|out|hou/.test(q)) return (p = P(m[1], q.replace(m[1], '{p}'))) ? brLast(p) : W(m[1]);
  if((m = q.match(/^how (?:much|many) (?:of )?(.+?) (?:should|must|do|shall) (?:i|we) (?:need to )?(?:order|buy|get)(?: for)?(.*)$/) || q.match(/^how (?:much|many) (?:should|must|do|shall) (?:i|we) (?:need to )?(?:order|buy|get) (?:of )?(.+?)(?: for (?:next |the next |the |a )?(.*))?$/)) && (p = P(m[1], q.replace(m[1], '{p}')))) return brOrderQty(p, q);
  if((m = q.match(new RegExp('^(?:can|could|may|kan) (?:i|we|ek|ons) (?:really )?(?:afford|spend|pay|buy|bekostig)\\b(.*?)' + BR_AMT + '(.*)$'))) && !/^\s*(?:you|blaze)\b/.test(m[1])) return brAfford(brNum(m[2]), (function(x){ var k = brCat(x); return k === 'Other' || k === 'Stock purchase' ? '' : k; })(m[1] + ' ' + m[3]));
  if(/^(?:who|which customer) (?:should|must|do) i (?:chase|call|phone|ask|remind|visit|contact)(?: up)?(?: first)?(?: (?:for|about) (?:money|payment|debt|the money))?$|^wie moet ek eerste (?:bel|vra)/.test(q)) return brChase();
  if((m = q.match(/^(?:is|how good is|can i trust|should i give|must i give|is it safe to give) (.+?)(?: (?:a |an )?(?:good|reliable|safe|bad) (?:customer|client|payer)| (?:more )?credit| on (?:credit|account))?$/)) && /customer|client|payer|trust|credit|account/.test(q) && (c = paCustomerIn(m[1]))) return brGood(c);
  if((m = q.match(/^how much (?:did|have) (?:i|we) (?:spend|spent|pay|paid) (?:on|for) (.+?) (?:this month|hierdie maand)?,? ?(?:compared (?:to|with)|vs|versus|against|and) (?:last month|the month before|laas maand)$/))) return brSpend(m[1].replace(/ this month$/, ''), q);
  if((m = q.match(new RegExp('^if (.+?) (?:pays?|gives?|settles?|betaal)(?: me| us| back)? (half|a third|a quarter|die helfte|' + BR_AMT + ')(?: of it)?,? (?:what|how much|hoeveel|wat).*(?:owe|left|remain|still|skuld).*$'))) && (c = paCustomerIn(m[1]))){
    var o = Number(c.balance) || 0; if(!(o > 0)) return { text:c.name + ' owes you nothing right now.' }; n = /half|helfte/.test(m[2]) ? o / 2 : /third/.test(m[2]) ? o / 3 : /quarter/.test(m[2]) ? o / 4 : brNum(m[3]); n = brR(n); return { text:n > o ? c.name + ' owes only ' + fmtMoney(o) + ', so ' + fmtMoney(brR(n - o)) + ' would be too much.' : c.name + ' would still owe ' + fmtMoney(brR(o - n)) + '.', lines:['Owes now: ' + fmtMoney(o), 'Payment: ' + fmtMoney(n)] };
  }
  if((m = q.match(/^(?:is it worth (?:keeping|selling|stocking|buying)|should i (?:keep|stop|still) (?:selling|buying|stocking|on selling)|should i (?:keep|stock|drop)|must i keep) (.+)$/)) && (p = P(m[1], q.replace(m[1], '{p}')))) return brKeep(p);
  if(/^(?:what (?:should|can|must|could) (?:i|we) do to|how (?:can|do|could|should|must) (?:i|we)|wat (?:kan|moet) (?:ek|ons) doen om|hoe (?:kan|maak) (?:ek|ons)) (?:make|earn|get|maak|verdien)? ?(?:more|meer) (?:money|profit|geld|wins|sales|verkope)(?: te (?:maak|verdien)| maak| verdien| kry)?$|^how (?:can|do|could|should) (?:i|we) (?:improve|grow|increase|boost) (?:my |our |the )?(?:profits?|business|shop|sales|income)$/.test(q)) return brMore();
  if(/^am i spending too much$|^are my (?:costs|expenses) too high$|^do i spend too much$|^spandeer ek te veel$/.test(q)) return brSpendMuch();
  return null;
}
/* the known command for a question that means the same */
function brAskSay(text){
  var q = brLow(brNorm(text));
  if(/^(?:how much|what) (?:must|do|should) (?:i|we) (?:have to |need to )?(?:sell|make) (?:a|per|each|every) (?:day|month) to (?:cover|pay)(?: all)? (?:my|our|the) (?:costs|expenses|bills)$|^how much (?:must|do|should) (?:i|we) (?:need to )?sell to break even$/.test(q)) return 'what is my break even';
  if(/^who (?:is|are) (?:my|our|the) (?:best|top|biggest|most loyal) (?:customers?|clients?)$/.test(q)) return 'my best customers';
  if(/^(?:what (?:must|should) i do (?:today|first|now)|what is important today|wat moet ek vandag doen)$/.test(q)) return 'plan my day';
  return '';
}
/* one entry: an answer, or { say:... } with the command in known words */
function bzThink(text){
  if(typeof isManagerOrOwner !== 'function' || !State.session || !isManagerOrOwner()) return null; var s = '', r = null;
  try{ r = bzReason(text) || bzFill(text); }catch(e){ r = null; } if(r) return r;
  try{ var t = brNorm(text); s = brAskSay(text) || (BR_ASK.test(t) ? '' : brSay(t) || (/^\s*voeg\b/i.test(text) ? t : '')); }catch(e){ s = ''; } return s ? { say:s } : null;
}
