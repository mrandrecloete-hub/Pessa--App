/* ---- Blaze does it, or asks for the one thing that is missing (owner, 2026-12-27: "blaze needs to do the most, if he ask it, he must execute it") ----
   doFirst(text) runs before the other rules, on Blaze's page, in his bar and in the team chat. Two parts:
   1. bdAsk: a job with a piece missing ("set my business phone to") gets one short question. The next message is read as the answer,
      a wrong answer is asked again, "cancel" stops, and anything that is not an answer is treated as a new request.
   2. bdRules: jobs Pesa could already do but Blaze did not know the words for.
   Safety stays as it was: whatever saves, changes stock or money shows Confirm first, refunds and removals go through their own page. Spec bdo_t. */
var _bdNeed = null, BD_WAIT = 600000;
var BD_STOP = /^(?:cancel|stop|never ?mind|forget it|skip(?: it)?|not now|leave it|no(?: thanks?)?|nee|nein)$/i;
/* words that start a new request, so they are never taken as somebody's name or address */
var BD_NEW = /^(?:what|who|how|why|when|where|which|is|are|can|could|do|does|did|open|show|go to|make|create|add|change|set|update|send|record|sell|print|delete|remove|tell|give|get|find|search|order|email|remind|write|read|check|close|call)\b/i;
function bdStaff(){ try{ return !!State.session && isManagerOrOwner(); }catch(e){ return false; } }
function bdMoney(s){ var m = String(s || '').replace(/\s/g, '').match(/^(?:n\$|nad|\$)?(\d+(?:[.,]\d{1,2})?)(?:n\$|nad|dollars?|each)?$/i), n = m ? Number(m[1].replace(',', '.')) : 0; return n > 0 ? n : null; }
/* each kind of answer: gives back the value, null when it is not an answer at all, or { bad:'why' } to ask again */
var BD_KIND = {
  phone:function(a){ var v = a.replace(/^[^\d+]*(?=[+\d])/, ''); if(!/\d/.test(a) || BD_NEW.test(a) || a.length - v.length > 24) return null; return /^\+?[\d ()\-]{7,18}$/.test(v) ? v.trim() : /^[+\d][\d ()\-]*$/.test(v) ? { bad:v + ' ' + tr('does not look like a phone number.') } : null; },
  email:function(a){ var v = (a.match(/\S*@\S*/) || [])[0]; if(!v) return a.indexOf(' ') < 0 && !BD_NEW.test(a) ? { bad:a + ' ' + tr('does not look like an email address.') } : null; return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : { bad:v + ' ' + tr('does not look like an email address.') }; },
  code:function(a){ var v = a.replace(/^(?:it is|it's|its|the number is|number)\s+/i, ''); return /\d/.test(v) && v.length <= 30 && !BD_NEW.test(v) ? v : null; },
  money:function(a){ var v = bdMoney(a.replace(/^(?:it is|it's|to|at|for|make it|the price is|price)\s+/i, '')); if(v != null) return v; return /^(?:n\$|nad|\$)?\s*[\d.,\-]+$/i.test(a) ? { bad:tr('That is not an amount I can use.') } : null; },
  whole:function(a){ var m = a.match(/^(?:it is|to|add)?\s*(\d{1,6})(?:\s+[a-z]+)?$/i); return m && +m[1] > 0 ? +m[1] : null; },
  text:function(a){ var v = a.replace(/^(?:it is|it's|the name is|called)\s+/i, '').trim(); return v && v.length <= 200 && !BD_NEW.test(v) && !/\?$/.test(a) ? v : null; },
  any:function(a){ return a; }
};
/* asks one question; make(value) gives the result to show, exactly like any other request */
function bdAsk(q, kind, make, more){
  more = more || {}; _bdNeed = { q:q, kind:kind, make:make, more:more, at:Date.now() };
  return { text:(more.pre ? more.pre + ' ' : '') + q, lines:more.lines || [], choices:more.choices || null, ask:true };
}
function bdAnswer(text){
  var n = _bdNeed; if(!n) return null; _bdNeed = null;
  if(Date.now() - n.at > BD_WAIT || !bdStaff()) return null;
  var a = String(text || '').trim().replace(/[.!]+$/, ''); if(!a) return null;
  if(BD_STOP.test(a)) return { text:tr('Cancelled. Nothing was changed.') };
  if(bdDaily(a, true)) return null;      // "help" is never somebody's name or a product
  var v = BD_KIND[n.kind](a); if(v == null) return null;
  if(v && v.bad) return bdAsk(n.q, n.kind, n.make, Object.assign({}, n.more, { pre:v.bad }));
  return n.make(v);
}
/* "please help me understand: ...", "in simple words, ...": the question behind the polite words */
function bdPlain(text){
  var t = String(text || '').trim(), m = t.match(/^(?:please help me understand|could you guide me through this|can you guide me through this|in simple words|in plain words|i(?:'|\u2019)?m not sure about this|i am not sure about this|i do ?n(?:o|'|\u2019)t understand)\s*[:,.]\s*(\S.{3,})$/i);
  return m ? m[1] : '';
}
/* Everyday shop words that must work without internet (owner, 2026-12-27). look:true only asks whether the words belong here. */
function bdDaily(text, look){
  var q = String(text || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/^(?:(?:hey|hi|please|blaze|ok(?:ay)?|sorry)[\s,]+)+/, '').replace(/[?!.\s]+$/, '').replace(/[\s,]+(?:please|asseblief|bitte)$/, '').replace(/\s+/g, ' '), id = '', st = bdStaff();
  if(!q || q.length > 120) return null;
  if(/^(?:help|help me|i need (?:some )?help|i need your help|can you help(?: me)?|hulp|help my|hilfe|menu|options)$/.test(q)) id = 'help';
  else if(/^(?:how (?:do|can|must|should) (?:i|we) (?:use|start(?: with)?|begin(?: with)?|work with) (?:pesa|this app|the app|this)|how does (?:pesa|this app|the app|this) work|(?:i am|i'm) new(?: here)?(?:[.,] ?where (?:should|do|must) i start)?|where (?:should|do|must) i start|show me how (?:to use )?(?:pesa|this|the app)(?: works)?)$/.test(q)) id = 'start';
  else if(/\b(?:discount|afslag|rabatt)\b/.test(q) && !/\d/.test(q) && !/\b(?:report|total|today|month|week|year|who|gave|given|approve[ds]?|remove|supplier)\b/.test(q) && /^(?:discount$|afslag$|rabatt$|(?:i|we) (?:want|need|would)|how|can|may|give|add|put|apply|where|(?:the |my |a )?(?:customer|client))/.test(q)) id = 'disc';
  else if(!/cash ?back(?:s)? (?:offer|reward)|\b(?:how much|how many|report|policy|today|month|week|supplier|last sale)\b/.test(q) && /\b(?:wants?|needs?|give|get|asks? for|asking for)\b.*\b(?:money|cash) back\b|\b(?:wants?|needs?|asks? for|asking for) (?:a |his |her |their )?refund\b|^(?:how (?:do|can) (?:i|we) )?(?:give|do|make) (?:a |the )?(?:customer |client )?(?:a )?refund$|^(?:how (?:do|can) (?:i|we) )?refund (?:a |the )?(?:customer|client)$|\b(?:customer|client)\b.*\b(?:returned|is returning|wants to return|brought back|brings back)\b/.test(q)) id = 'back';
  else if(/\b(?:printer|drukker|drucker)\b/.test(q) && /\b(?:not|n't|isn't|won't|doesn't|can't|cannot|stuck|broken|problem|trouble|help|stopped|connect|set ?up|nie|nicht|offline)\b|n't\b/.test(q) || /^(?:it |pesa |i )?(?:does not|doesn't|do not|won't|will not|can't|cannot|can not) print(?: (?:receipts?|slips?|anything))?$/.test(q)) id = 'printer';
  else if(/^(?:(?:i|we) (?:want|need|have|would like) to |how (?:do|can|must) (?:i|we) |can (?:i|you) |where (?:do|can) i )?(?:re)?print(?: out)? (?:(?:a|the|my|another|some|his|her|their|customer's|the customer's) )?(?:receipts?|(?:till )?slips?|kwitansie)(?: again| for (?:a|the|my) customer)?$|^(?:the )?(?:customer|client) (?:wants|needs|asks for) (?:a |his |her |their |the )?(?:receipt|slip)$/.test(q)) id = 'receipt';
  else if(/^(?:show me |where is |tell me about |give me )?(?:all )?my money$|^how is my money(?: doing)?$/.test(q)) id = 'money';
  if(!id) return null; if(look) return { id:id };
  if(id === 'help') return { text:tr('I can help. Tap one, or tell me in your own words.'), lines:[], ask:true, choices:st ? [['Today’s sales', 'how much did I sell today'], ['How do I sell?', 'how do I record a sale'], ['Add a product', 'add a product'], ['Make an invoice', 'make an invoice'], ['Give a discount', 'give a discount'], ['Money back', 'the customer wants his money back'], ['Printer problem', 'my printer is not working']] : [['Give a discount', 'give a discount'], ['Print a receipt', 'print a receipt'], ['Printer problem', 'my printer is not working']] };
  if(id === 'start') return { text:tr('Pesa in four steps:'), lines:[tr('1. Stock: add what you sell, with a price and how many you have.'), tr('2. Sell: tap the products, then Charge, and choose how the customer pays.'), tr('3. Reports: see what you sold, what you spent and your profit.'), tr('4. End of day: count the cash and close the till.')], ask:true, choices:st ? [['Add a product', 'add a product'], ['Open Sell', 'open sell'], ['Today’s sales', 'how much did I sell today']] : [['Open Sell', 'open sell']] };
  if(id === 'disc'){
    var ln = st ? [] : [tr('A manager or the owner must approve a discount.')];
    if(cartPositiveTotal() > 0) return bdOpen(tr('Opening the payment page at the discount. Type the percent or the amount, then tap Apply discount.'), function(){ openChargeSheet(); var b = document.getElementById('dscOpen'); if(b) b.click(); }, ln);
    return bdOpen(tr('Put the products in the cart first. Then tap Charge and Give a discount.'), function(){ closeModal(); setTab('sell'); }, [tr('Or tell me when the cart is full, for example: give 10% discount.')].concat(ln));
  }
  if(id === 'back'){
    if(!bdLastSale()) return { text:tr('There is no sale to refund yet.'), lines:[tr('When there is one: open Sales and refunds, tap the sale, then Refund.')] };
    if(!st) return { text:tr('A manager or the owner must do a refund. Please call them.') };
    return bdOpen(tr('Opening your sales. Tap the sale, then Refund. Choose the items and the reason there.'), openSalesLedgerSheet);
  }
  if(id === 'receipt'){
    var ls = bdLastSale(); if(!ls) return { text:tr('There is no sale yet, so there is no receipt to print.'), lines:[tr('After every sale, tap Print to receipt printer, or Receipt PDF.')] };
    return bdOpen(tr('Opening the last receipt. Tap Print there.'), function(){ openSaleDetailSheet(ls.id); var b = document.getElementById('sdDoc'); if(b) b.click(); }, [(ls.receiptNo || '') + ' ' + fmtMoney(ls.total)].concat(st ? [tr('For an older receipt, open Sales and refunds and tap the sale.')] : []));
  }
  if(id === 'printer') return { text:tr('Let us check the printer, one step at a time:'), lines:[tr('1. Is it switched on, with paper in it and near this device?'), tr('2. Use Chrome or Edge. iPhone and iPad cannot connect to a receipt printer this way.'), tr('3. On the Till page, choose how it is connected: Bluetooth, USB cable, COM port or RawBT.'), tr('4. Tap Open drawer there to test it.'), tr('Still nothing? Use Receipt PDF, so your customer still gets a receipt.')], ask:true, choices:st ? [['Open the Till page', 'open till']] : null };
  if(!st) return { text:tr('Only the owner or a manager can see that.') };
  var r = docSmartParse('how much did I sell today'), owe = (State.customers || []).reduce(function(a, c){ return a + Math.max(0, Number(c.balance) || 0); }, 0);
  return { text:r.text, lines:(r.lines || []).concat([tr('Customers owe you') + ' ' + fmtMoney(owe) + '.']), ask:true, choices:[['Profit this month', 'what is my profit this month'], ['Who owes me', 'who owes me'], ['What I spent this month', 'how much did I spend this month']] };
}
var _bdIn = false;      // while a job is being worked out, the sentences it passes on go straight to the other rules
function doFirst(text){
  if(_bdIn) return null;
  _bdIn = true;
  try{ var pl = bdPlain(text); if(pl){ _bdIn = false; return docSmartParse(pl); } var r = frnAnswer(text) || bdAnswer(text) || bdDaily(text) || bfAnswer(text); return r || (bdStaff() && !(!LINK.running && linkSplit(text)) ? bdRules(String(text || '').trim()) : null); } finally { _bdIn = false; }
}
/* one product by name: calls next(product), asks which one, or says it is not there */
function bdProduct(name, next){
  name = String(name || '').replace(/^(?:the|my|our|some|all)\s+/i, '').trim();
  var f = docFindProducts(name);
  if(f.length === 1) return next(f[0]);
  if(!f.length){ var near = agNear(name); if(!near.length) return null; f = near.map(function(n){ return docFindProducts(n)[0]; }).filter(Boolean); }
  if(!f.length) return null;
  return bdAsk(tr('Which product do you mean?'), 'text', function(v){ var g = docFindProducts(v); return g.length === 1 ? next(g[0]) : { text:v + ': ' + tr('not in your stock list') }; }, { choices:f.slice(0, 6).map(function(p){ return [p.name, p.name]; }) });
}
function bdPerson(name){ var n = String(name || '').trim(); if(/^(?:me|myself|my)$/i.test(n)) return (State.users || []).filter(function(u){ return State.session && u.id === State.session.userId; })[0] || null; return agentFindUser(n); }
/* the page agents fill in whole forms: when they can do the sentence, theirs is used, otherwise mine */
function bdAgents(t, mine){ var r = null; try{ r = docSmartParse(t); }catch(e){} return r && (r.confirm || r.run) && !/^(?:I did not understand|I cannot do that one)/.test(r.text || '') ? r : mine(); }
function bdDone(what, obj, id, msg){ try{ logAudit('update', obj, id || null, 'Blaze: ' + what); syncNowSafe(); }catch(e){} return msg; }
function bdOpen(text, run, lines){ return { text:text, lines:lines || [], run:run, open:true }; }
function bdLastSale(){ return (State.sales || []).filter(function(s){ return s.type !== 'refund' && s.type !== 'void'; }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); })[0] || null; }
/* "until friday", "today", "this weekend" for a special */
function bdDates(t){
  var d0 = new Date(), k = function(n){ var d = new Date(d0); d.setDate(d.getDate() + n); return todayKey(d); }, w = d0.getDay(), m;
  if(/\btoday\b/.test(t)) return { from:k(0), to:k(0) };
  if(/\btomorrow\b/.test(t)) return /\b(?:until|till|to)\b/.test(t) ? { from:k(0), to:k(1) } : { from:k(1), to:k(1) };
  if(/\bweekend\b/.test(t)) return { from:k(w === 0 ? 0 : 6 - w), to:k(w === 0 ? 0 : 7 - w) };
  if((m = t.match(/\b(?:until|till|to)\s+(sun|mon|tues|wednes|thurs|fri|satur)day\b/))){ var i = ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'].indexOf(m[1]); return { from:k(0), to:k((i - w + 7) % 7) }; }
  return null;
}
var BD_PQ = { vat:'What is your VAT number?', reg:'What is your registration number?', email:'What is your business email address?', phone:'What is your business phone number?', town:'Which town is your business in?', region:'Which region is your business in?',
  address:'What is your business address?', trading:'What is your trading name?', slogan:'What is your slogan?', name:'What is your business name?', myname:'What is your own name?', myphone:'What is your own phone number?' };
/* "set my business phone to", "change my VAT number", "my slogan is": the field is known, the value is not */
function bdProfile(q){
  var m = q.match(/^(?:set|set up|update|change|save|fill in|fill|add|put|enter|edit|correct)\s+(?:in\s+)?(?:(my|our)\s+)?(?:new\s+)?(.+?)(?:\s*(?:\bto|\bas|\bis|:|=))?$/) || q.match(/^(my|our)\s+(.+?)\s+(?:is|:|=)$/); if(!m) return null;
  var lab = m[2].trim(); if(!m[1] && !/^(?:business|company|shop|vat|slogan|tagline|trading)\b/.test(lab)) return null;
  var f = docProfileField(lab); if(!f) return null;
  var role = typeof secRoleNow === 'function' ? secRoleNow() : 'owner';
  if(f[2] !== 'me' && role !== 'owner' && role !== 'manager') return { text:'Only the owner or a manager can change the company details.' };
  var co = State.company || {}, st = State.settings || {}, me = bdPerson('me') || {}, now = f[2] === 'me' ? me[f[3]] : f[2] === 'settings' ? st[f[3]] : co[f[3]] || (f[2] === 'both' ? st.shopName : '');
  return bdAsk(tr(BD_PQ[f[0]]), /phone/.test(f[0]) ? 'phone' : f[0] === 'email' ? 'email' : /^(?:vat|reg)$/.test(f[0]) ? 'code' : 'text', function(v){ return docProfileSave([{ f:f, v:v }]); }, { lines:now ? [tr('Now it is') + ': ' + now] : /phone/.test(f[0]) ? [tr('For example') + ': 0811234567'] : [] });
}
function bdWriteOff(p, qty, why){
  var have = Number(p.stockQty) || 0;
  if(p.stockQty != null && qty > have) return { text:tr('You have only') + ' ' + have + ' x ' + p.name + ' ' + tr('in stock, so I cannot take off') + ' ' + qty + '.' };
  if(!why) return bdAsk(tr('What happened to it?'), 'text', function(v){ return bdWriteOff(p, qty, bdWhy(v) || 'other'); }, { choices:[['Damaged', 'damaged'], ['Spoiled or expired', 'spoiled'], ['Stolen', 'stolen'], ['Something else', 'other']] });
  return { text:tr('Take') + ' ' + qty + ' x ' + p.name + ' ' + tr('off your stock as') + ' ' + tr(why) + '? ' + tr('It goes from') + ' ' + have + ' ' + tr('to') + ' ' + (have - qty) + '.', lines:[tr('Loss at cost') + ': ' + fmtMoney(qty * (Number(p.costPrice) || 0))],
    confirm:function(){ var now = State.products.filter(function(x){ return x.id === p.id; })[0]; if(!now) return tr('That product is not there any more. Nothing was changed.'); wastageSave(now, qty, why, tr('Recorded by Blaze')); try{ syncNowSafe(); }catch(e){} return tr('Taken off your stock and recorded as wastage.'); } };
}
function bdWhy(t){ t = String(t || '').toLowerCase(); return /\b(?:broken?|broke|damaged?|cracked|torn|leak\w*|burst|fell)\b/.test(t) ? 'damage' : /\b(?:stolen|stole|theft|shoplift\w*)\b/.test(t) ? 'theft' : /\b(?:expired?|spoil\w*|rotten|sour|mould\w*|old|bad|stale)\b/.test(t) ? 'spoilage' : /\b(?:lost|missing|other)\b/.test(t) ? 'other' : ''; }
function bdSpecial(p, price, pct, when){
  var base = Number(p.sellPrice) || 0, to = pct ? Math.round(base * (100 - pct)) / 100 : price;
  var ask = function(pre){ return bdAsk(tr('What must the special price of') + ' ' + p.name + ' ' + tr('be?'), 'money', function(v){ return bdSpecial(p, v, 0, when); }, { pre:pre || '', lines:[tr('The normal price is') + ' ' + fmtMoney(base)] }); };
  if(!price && !pct) return ask();
  if(!(to > 0) || to >= base) return ask(fmtMoney(to) + ' ' + tr('is not lower than the normal price.'));
  var name = p.name + ' ' + tr('special'), lines = [when ? tr('From') + ' ' + when.from + ' ' + tr('to') + ' ' + when.to : tr('It runs until you stop it. Say: stop the special on') + ' ' + p.name];
  if(Number(p.costPrice) > to) lines.push(tr('Careful: this is below your cost price of') + ' ' + fmtMoney(p.costPrice));
  return { text:tr('Put') + ' ' + p.name + ' ' + tr('on special for') + ' ' + fmtMoney(to) + ' (' + tr('normally') + ' ' + fmtMoney(base) + ')?', lines:lines, confirm:function(){
    var s = { id:pwrCode(8).toLowerCase(), type:'price', name:name, items:[{ i:p.id, q:1 }], price:to, days:[], on:true, from:when ? when.from : '', to:when ? when.to : '' };
    btSave({ specials:pwrSpecials().concat([s]) }); pwrLog('special', s.id, 'Blaze saved special ' + name); try{ renderCartBar(); syncNowSafe(); }catch(e){}
    return tr('The special is on. The till uses the new price by itself.'); } };
}
function bdRules(text){
  var t = text.replace(/[?!.\s]+$/, '').replace(/^(?:(?:hey|hi|please|blaze|ok(?:ay)?)[\s,]+)+/i, '').replace(/^(?:can|could|will|would) you (?:please )?(?=\w)|^(?:i (?:want|need|would like) (?:you )?to|help me(?: to)?|let'?s)\s+/i, '').replace(/[\s,]+(?:please|asseblief|bitte)$/i, '').trim(), q = t.toLowerCase(), m, u, f;
  if(!q || q.length > 240) return null;
  if((f = dsgAsk(t))) return f;
  if((f = bdProfile(q))) return f;

  /* ---- stock ---- */
  if(/^(?:add|create|new|make)\s+(?:a\s+|an\s+)?(?:new\s+)?(?:product|item)$/.test(q)) return bdAsk(tr('What is the product called?'), 'text', function(v){ return bdRules('add product ' + v) || docSmartParse('add product ' + v); }, { lines:[tr('For example') + ': Fanta 500ml'] });
  if((m = t.match(/^(?:add|create|new)\s+(?:a\s+)?(?:new\s+)?product\s+(?:called\s+|named\s+)?(.+)$/i)) && !/\b(?:price|sell\w*|cost|stock|qty|quantity|at|for|we have|barcode)\b/i.test(m[1]) && !/n\$/i.test(m[1])){
    var nm = m[1].trim(); if(docFindProducts(nm).some(function(p){ return p.name.toLowerCase() === nm.toLowerCase(); })) return null;
    return bdAsk(tr('What do you sell') + ' ' + nm.charAt(0).toUpperCase() + nm.slice(1) + ' ' + tr('for?'), 'any', function(v){ var p = bdMoney(v); if(p != null) return docSmartParse('add product ' + nm + ' price ' + p); return /\d/.test(v) && /\b(?:price|sell|cost|stock)\b/i.test(v) ? docSmartParse('add product ' + nm + ' ' + v.replace(/^\s*(?=\d)/, 'price ').replace(/,/g, ' ')) : docSmartParse(v); }, { lines:[tr('For example') + ': 15, ' + tr('or') + ': 15 cost 10 stock 24'] });
  }
  if(/^(?:add|receive|restock|book in|put in)\s+(?:new\s+|some\s+|more\s+)?stock$|^restock$|^stock came in$/.test(q)) return bdAsk(tr('Which product came in, and how many?'), 'text', function(v){ return /\d/.test(v) ? docSmartParse('add ' + v.replace(/^add\s+/i, '').replace(/^(\D+?)\s+x?\s*(\d+)$/, '$2 $1') + ' to stock') : bdRules('add ' + v + ' to stock') || { text:v + ': ' + tr('not in your stock list') }; }, { lines:[tr('For example') + ': 10 milk'] });
  if((m = t.match(/^(?:add|receive|restock)\s+(?:more\s+|stock\s+(?:to|for|of)\s+)?([^\d]+?)(?:\s+(?:to|in|into)\s+(?:the\s+|my\s+)?stock|\s+stock)?$/i)) && (/stock|receive/i.test(t)) && docFindProducts(m[1]).length) return bdProduct(m[1], function(p){ return bdAsk(tr('How many') + ' ' + p.name + ' ' + tr('came in?'), 'whole', function(n){ return docSmartParse('add ' + n + ' ' + p.name + ' to stock'); }, { lines:[tr('In stock now') + ': ' + (p.stockQty || 0)] }); });
  if(/^(?:change|set|update|edit)\s+(?:a\s+|the\s+)?(?:selling\s+)?prices?$/.test(q)) return bdAsk(tr('Which product, and what must the new price be?'), 'text', function(v){ var x = v.match(/^(.+?)\s+(?:to\s+|at\s+|for\s+|=\s*)?(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)$/i); return x ? docSmartParse('change price of ' + x[1] + ' to ' + x[2]) : bdRules('change price of ' + v) || { text:v + ': ' + tr('not in your stock list') }; }, { lines:[tr('For example') + ': milk 25'] });
  if((m = t.match(/^(?:change|set|update|edit)\s+(?:the\s+)?(?:selling\s+)?price\s+(?:of|for|on)\s+(.+?)(?:\s+to)?$/i) || t.match(/^(?:change|set|update|edit)\s+(?:the\s+)?(.+?)(?:'s|’s)?\s+(?:selling\s+)?price(?:\s+to)?$/i)) && !/\b(?:to|at)\s+(?:n\$|\$)?\s*\d/i.test(m[1]) && !/%|\ball\b|\bcost\b/i.test(m[1])) return bdProduct(m[1], function(p){ return bdAsk(tr('What must the new price of') + ' ' + p.name + ' ' + tr('be?'), 'money', function(n){ return docSmartParse('change price of ' + p.name + ' to ' + n); }, { lines:[tr('Now it is') + ' ' + fmtMoney(p.sellPrice || 0)] }); });
  if((m = t.match(/^(?:set|make|change)\s+(?:the\s+)?([a-z][^\d]*?)\s+(?:to|at)\s+(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)$/i)) && !/\b(?:price|stock|cost|low|target|goal|discount|vat|tax|limit|number|phone)\b/i.test(m[1]) && docFindProducts(m[1]).length){ var sv = m[2];
    return bdProduct(m[1], function(p){ return bdAsk(tr('Is') + ' ' + sv + ' ' + tr('the price of') + ' ' + p.name + ' ' + tr('or how many you have?'), 'text', function(v){ return /stock|many|count|have/i.test(v) ? docSmartParse('set ' + p.name + ' stock to ' + sv) : /price|n\$|sell/i.test(v) ? docSmartParse('change price of ' + p.name + ' to ' + sv) : { text:tr('I did not get that.') }; }, { lines:[tr('Now it is') + ' ' + fmtMoney(p.sellPrice || 0) + ', ' + tr('In stock now') + ': ' + (p.stockQty || 0)], choices:[['The price', 'price'], ['The stock', 'stock']] }); }); }
  if((m = t.match(/^add\s+(\d+)\s+(?:more\s+)?(?:stock|units?|pieces)\s+(?:to|for|of|on)\s+(.+)$/i))) return docSmartParse('add ' + m[1] + ' ' + m[2] + ' to stock');
  if((m = t.match(/^(?:rename|change\s+the\s+name\s+of)\s+(?:the\s+)?(?:product\s+)?(.+?)(?:\s+(?:to|as|into)(?:\s+(.+))?)?$/i)) && docFindProducts(m[1]).length){
    var to0 = m[2]; return bdProduct(m[1], function(p){ var go = function(v){ v = v.replace(/^["'“]|["'”]$/g, '').trim(); v = v.charAt(0).toUpperCase() + v.slice(1); if(!v || v.length > 80) return { text:tr('That name is too long.') };
      if(State.products.some(function(x){ return x.id !== p.id && String(x.name).toLowerCase() === v.toLowerCase(); })) return { text:v + ' ' + tr('is already in your stock list.') };
      return { text:tr('Rename') + ' ' + p.name + ' ' + tr('to') + ' ' + v + '?', confirm:function(){ refs.products.doc(p.id).update({ name:v, updatedAt:new Date().toISOString() }); return bdDone('renamed ' + p.name + ' to ' + v, 'product', p.id, tr('Renamed.')); } }; };
      return to0 ? go(to0) : bdAsk(tr('What must the new name of') + ' ' + p.name + ' ' + tr('be?'), 'text', go); });
  }
  m = t.match(/^(?:write ?off|throw(?:n)? (?:away|out)|threw (?:away|out)|scrap|waste|record (?:wastage|waste)(?: of)?|take off|take away)\s+(?:(\d+)\s*(?:x\s+)?)?(?:the\s+)?(.+?)(?:[\s,]+(?:because|as|it|they|is|are|was|were|got|-)?\s*((?:broken?|broke|damaged?|cracked|expired?|spoil\w*|rotten|stolen|sour|lost|missing)\b.*))?$/i) || t.match(/^take\s+(\d+)\s*(?:x\s+)?(.+?)\s+(?:off|out)(?:\s+(?:of\s+)?(?:the\s+|my\s+)?stock)?(?:[\s,]+(.*))?$/i) || t.match(/^(\d+)\s*(?:x\s+)?(.+?)\s+(?:(?:is|are|was|were|got|has|have)\s+)?((?:broken?|broke|damaged|cracked|expired|spoil\w*|rotten|stolen|sour)\b.*)$/i);
  if(m && !/^(?:discount|customer|invoice)/i.test(m[2]) && docFindProducts(m[2]).length){ var wq = m[1] ? parseInt(m[1], 10) : 0, wy = bdWhy(m[3]);
    if(/^record/i.test(t)){ var wr = bdAgents(t, function(){ return null; }); if(wr) return wr; }
    return bdProduct(m[2], function(p){ return wq ? bdWriteOff(p, wq, wy) : bdAsk(tr('How many') + ' ' + p.name + ' ' + tr('must I take off?'), 'whole', function(n){ return bdWriteOff(p, n, wy); }, { lines:[tr('In stock now') + ': ' + (p.stockQty || 0)] }); }); }
  if((m = q.match(/^(?:stop|end|cancel|remove|take off)\s+(?:the\s+)?special\s+(?:on|for|of)\s+(.+)$/) || q.match(/^take\s+(.+?)\s+off\s+special$/))) return bdProduct(m[1], function(p){ var on = pwrSpecials().filter(function(s){ return s.on !== false && (s.items || []).length === 1 && s.items[0].i === p.id; });
    if(!on.length) return bdOpen(p.name + ': ' + tr('no special of its own is on. Here are all your specials.'), pwrOpenSpecials);
    return { text:tr('Stop the special on') + ' ' + p.name + '? ' + tr('The normal price of') + ' ' + fmtMoney(p.sellPrice) + ' ' + tr('comes back.'), confirm:function(){ btSave({ specials:pwrSpecials().map(function(s){ return on.some(function(o){ return o.id === s.id; }) ? Object.assign({}, s, { on:false }) : s; }) }); pwrLog('special', on[0].id, 'Blaze stopped special ' + on[0].name); try{ renderCartBar(); syncNowSafe(); }catch(e){} return tr('The special is stopped.'); } }; });
  if((m = q.match(/^(?:put|place|set|make)\s+(.+?)\s+on\s+(?:a\s+)?(?:special|promotion|promo|sale)\b(.*)$/) || q.match(/^(?:make|create|add)\s+a\s+(?:special|promotion|promo)\s+(?:on|for)\s+(.+?)((?:\s+(?:at|for|of)\s+.*)?)$/)) && docFindProducts(m[1]).length){
    var sr = m[2] || '', pc = sr.match(/(\d{1,2})\s*(?:%|percent)/), pr = pc ? null : sr.match(/(?:for|at|to|of)?\s*(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)/), wh = bdDates(sr);
    if(!wh && /\b(?:until|till|from|between|next)\b/.test(sr)) return bdOpen(tr('Those dates I cannot read. Here are your specials: tap New special and choose them.'), pwrOpenSpecials);
    return bdProduct(m[1], function(p){ return bdSpecial(p, pr ? Number(pr[1].replace(',', '.')) : 0, pc ? +pc[1] : 0, wh); }); }
  if(/^(?:make|create|add|new)\s+(?:a\s+)?(?:new\s+)?(?:special|promotion|promo)$/.test(q)) return bdAsk(tr('Which product, and what must the special price be?'), 'text', function(v){ var x = v.match(/^(.+?)\s+(?:for\s+|at\s+|to\s+)?(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)$/i); return bdRules('put ' + (x ? x[1] + ' on special for ' + x[2] : v + ' on special')) || { text:v + ': ' + tr('not in your stock list') }; }, { lines:[tr('For example') + ': milk 18'] });
  if((m = q.match(/^(?:set|change|update|make)\s+(?:the\s+|my\s+)?low[ -]stock(?:\s+(?:alert|level|warning|limit|number)s?)?(?:\s+(?:for|of|on)\s+(.+?))?\s+(?:to|at|=)\s+(\d{1,5})$/))){ var ln = +m[2];
    if(m[1]) return bdProduct(m[1], function(p){ return { text:tr('Warn you when') + ' ' + p.name + ' ' + tr('is down to') + ' ' + ln + '?', confirm:function(){ refs.products.doc(p.id).update({ lowStock:ln, updatedAt:new Date().toISOString() }); return bdDone('set the low stock level of ' + p.name + ' to ' + ln, 'product', p.id, tr('Saved.')); } }; });
    return { text:tr('Warn you when a product is down to') + ' ' + ln + '?', lines:[tr('Products with their own level keep it.')], confirm:function(){ btSave({ lowStockDefault:ln }); return bdDone('set the low stock level to ' + ln, 'settings', null, tr('Saved.')); } }; }
  if((m = t.match(/^(?:print|make|create)\s+(?:a\s+|the\s+|some\s+)?barcodes?(?:\s+labels?)?(?:\s+(?:for|of)\s+(.+))?$/i))){ var lbl = function(p){ return bdOpen(p ? tr('Opening Barcode labels with') + ' ' + p.name + ' ' + tr('ticked.') : tr('Opening Barcode labels.'), function(){ openLabelsSheet(); if(!p) return; var s = document.getElementById('lbQ'), a = document.getElementById('lbAll'); if(s){ s.value = p.name; s.dispatchEvent(new Event('input', { bubbles:true })); } if(a) a.click(); }); }; return m[1] ? bdProduct(m[1], lbl) : lbl(null); }
  if((m = t.match(/^order\s+(\d+\s*(?:x\s+)?.+?)(?:\s+from\s+(.+))?$/i)) && docItems(m[1]).items.length){ var its = m[1], sup = (State.suppliers || []), who = m[2] ? sup.filter(function(s){ return s.name.toLowerCase().indexOf(m[2].toLowerCase()) >= 0; }) : sup;
    var po = function(s){ return bdAgents('order ' + its + ' from ' + s.name, function(){ return bdOpen(tr('Opening a purchase order for') + ' ' + s.name + '.', function(){ agFormStart({ def:agForms().filter(function(x){ return x.k === 'po'; })[0], who:s.name }); setTimeout(function(){ if(_bzJob && _bzJob.form && _bzJob.form.k === 'po' && _bzJob.field === 'items') agFormAnswer(its); }, 350); }); }); };
    if(!sup.length) return bdAsk(tr('You have no suppliers yet. What is the supplier’s name?'), 'text', function(v){ return docSmartParse('add supplier ' + v); });
    if(who.length === 1) return po(who[0]);
    return bdAsk(tr('Which supplier must the order go to?'), 'text', function(v){ var h = sup.filter(function(s){ return s.name.toLowerCase().indexOf(v.toLowerCase()) >= 0; })[0]; return h ? po(h) : { text:tr('I could not find a supplier called') + ' ' + v + '.' }; }, { choices:(who.length ? who : sup).slice(0, 6).map(function(s){ return [s.name, s.name]; }) }); }

  /* ---- customers, suppliers, people ---- */
  if((m = q.match(/^(?:add|create|new|register)\s+(?:a\s+|an\s+)?(?:new\s+)?(customer|supplier|employee|staff member|cashier|worker)$/))){ var kd = /customer|supplier/.test(m[1]) ? m[1] : 'employee', as = m[1] === 'cashier' ? ' as cashier' : ''; return bdAsk(tr(kd === 'customer' ? 'What is the customer’s name?' : kd === 'supplier' ? 'What is the supplier’s name?' : 'What is the employee’s name?'), 'text', function(v){ return docSmartParse('add ' + kd + ' ' + v + as); }, { lines:kd === 'employee' ? [] : [tr('You can add the phone number too, for example') + ': Maria 0812345678'] }); }
  if((m = t.match(/^(call|phone|ring|whatsapp|text)\s+(.+)$/i)) && (f = docFindCustomerIn(m[2])) && !f.before.trim()){ var c = f.c, wa = /whatsapp|text/i.test(m[1]), msg = f.after.replace(/^[\s,:]*(?:that|to say|saying)?\s*/i, '');
    if(!c.phone) return bdAsk(tr('I have no phone number for') + ' ' + c.name + '. ' + tr('What is it?'), 'phone', function(v){ return { text:tr('Save this phone number for') + ' ' + c.name + '?', lines:[v], confirm:function(){ refs.customers.doc(c.id).update({ phone:v }); return bdDone('saved the phone number of ' + c.name, 'customer', c.id, tr('Saved.') + ' ' + tr('Ask me again and I open it.')); } }; });
    return { text:wa ? tr('Open WhatsApp to') + ' ' + c.name + '?' : tr('Call') + ' ' + c.name + '?', lines:[c.phone].concat(wa && msg ? [msg] : []), confirmLabel:wa ? 'Open WhatsApp' : 'Call', confirm:function(){ if(wa) window.open(buildWhatsAppUrl(c.phone, msg), '_blank', 'noopener'); else location.href = 'tel:' + String(c.phone).replace(/[^\d+]/g, ''); return tr(wa ? 'WhatsApp is opening. You send the message there.' : 'Your phone is opening the call.'); } }; }
  if((m = t.match(/^(?:send|write|give)\s+(.+?)\s+(?:a\s+)?(?:payment\s+)?reminder$/i) || t.match(/^(?:send|write)\s+(?:a\s+)?(?:payment\s+)?reminder\s+to\s+(.+)$/i) || t.match(/^remind\s+(.+?)\s+(?:to pay|about (?:the|their) (?:debt|account|money))$/i)) && (f = docFindCustomerIn(m[1]))){ var rc = f.c;
    if(!(Number(rc.balance) > 0)) return { text:rc.name + ' ' + tr('owes you nothing right now.') };
    return { text:tr('Send') + ' ' + rc.name + ' ' + tr('a payment reminder on WhatsApp?'), lines:[btReminderText(rc)].concat(rc.phone ? [] : [tr('There is no phone number saved, so you choose the person in WhatsApp.')]), confirmLabel:'Open WhatsApp', confirm:function(){ window.open(rc.phone ? buildWhatsAppUrl(rc.phone, btReminderText(rc)) : 'https://wa.me/?text=' + encodeURIComponent(btReminderText(rc)), '_blank', 'noopener'); return tr('WhatsApp is opening. You send the message there.'); } }; }
  if((m = t.match(/^(?:message|tell|notify|inform)\s+(?:the\s+|my\s+|all\s+(?:the\s+|my\s+)?)?(?:team|staff|employees|workers|everyone|everybody)\b[\s:,]*(?:that\s+|to\s+)?(.*)$/i) || t.match(/^send\s+(?:a\s+)?message\s+to\s+(?:the\s+|my\s+|all\s+(?:the\s+|my\s+)?)?(?:team|staff|employees|workers|everyone|everybody)\b[\s:,]*(.*)$/i))){ var tell = function(v){ return agentParse('message everyone ' + v); }; /* not docSmartParse: that comes back here */ return m[1] ? tell(m[1]) : bdAsk(tr('What must the message to your team say?'), 'any', tell); }
  if((m = t.match(/^(?:clock|check)\s+(in|out)\s+(.+)$/i) || (m = t.match(/^(?:clock|check)\s+(.+?)\s+(in|out)$/i)) && [m[0], m[2], m[1]])){ u = bdPerson(m[2]); if(!u) return { text:tr('I could not find an employee called') + ' ' + m[2] + '.' }; var cin = /in/i.test(m[1]), op = clockOpenLog(u.id);
    if(cin && op && Date.now() - new Date(op.inAt) < 16 * 3600000) return { text:u.name + ' ' + tr('is already clocked in.') }; if(!cin && !op) return { text:u.name + ' ' + tr('is not clocked in.') };
    return { text:(cin ? tr('Clock in') : tr('Clock out')) + ' ' + u.name + ' ' + tr('now?'), confirm:function(){ if(cin) clockIn(u); else clockOut(u, true); try{ syncNowSafe(); }catch(e){} return u.name + ': ' + tr(cin ? 'clocked in.' : 'clocked out.'); } }; }
  if((m = q.match(/^(?:give|book|record|put in|request)\s+(.+?)\s+(?:a\s+|the\s+|some\s+)?(?:day off|days off|leave|sick leave|annual leave|off)\b(.*)$/)) && (u = bdPerson(m[1]))){ var ld = bdDates(m[2] || '') || {}, lt = /sick/.test(q) ? 'sick' : ''; return bdAgents(t, function(){ return bdOpen(tr('Opening the leave form for') + ' ' + u.name + '. ' + tr('Check the dates, then tap Save.'), function(){ openLeaveForm(u.id, { type:lt, from:ld.from || '', to:ld.to || '' }); }); }); }
  if(/^(?:run|do|make|open|prepare)?\s*(?:the\s+|my\s+)?(?:payroll|pay ?run)$|^pay\s+(?:the\s+|my\s+)?(?:salaries|wages|staff|employees|workers|team)$/.test(q)) return bdOpen(tr('Opening Payroll. Check the hours and the amounts there before anything is paid.'), openPayrollSheet);
  if((m = q.match(/^(?:change|reset|set|edit)\s+(.+?)(?:'s|’s)?\s+(?:pin|password)$/)) || (m = q.match(/^(?:change|reset|set)\s+(?:the\s+)?(?:pin|password)\s+(?:of|for)\s+(.+)$/))){ if(/^(?:my|my own|own|the|a)$/.test(m[1])) return bdOpen(tr('Opening the page to change your own password or PIN.'), function(){ openMyProfileSheet(); var b = document.getElementById('mpPw'); if(b) b.click(); }); u = bdPerson(m[1]); if(u) return bdOpen(tr('Opening') + ' ' + u.name + '. ' + tr('Type the new PIN or password there, then save.'), function(){ openStaffSheet(u); }); }

  /* ---- money ---- */
  if((m = q.match(/^(?:record|log|add|enter|capture|i paid|paid|pay)\s+(?:the\s+|my\s+|for\s+)?(rent|electricity|water|airtime|internet|transport|fuel|petrol|diesel|cleaning|repairs?|insurance|municipality|municipal bill|water bill|electricity bill|phone bill)$/))) return bdAsk(tr('How much was it?'), 'money', function(v){ return docSmartParse('add expense ' + v + ' for ' + m[1]); }, { lines:[m[1].charAt(0).toUpperCase() + m[1].slice(1)] });
  if((m = q.match(/^(?:set|change|update|make)\s+(?:a\s+|the\s+|my\s+)?(?:new\s+)?(?:(daily|monthly|month|day)\s+)?(?:sales?\s+)?(?:target|goal)(?:\s+(?:of|to|at|=))?\s*(?:n\$|\$)?\s*(\d[\d ,.]*)?(?:\s*(?:(?:a|per|each|every|for the|for each)\s+)?(day|month|daily|monthly))?$/))){
    var per = /day|daily/.test(m[1] || m[3] || '') ? 'daily' : /month/.test(m[1] || m[3] || '') ? 'monthly' : '', tv = m[2] ? Number(m[2].replace(/[ ,](?=\d{3})/g, '').replace(',', '.')) : 0;
    var save = function(k, v){ return { text:tr(k === 'daily' ? 'Set your sales target for each day to' : 'Set your sales target for each month to') + ' ' + fmtMoney(v) + '?', lines:btTargets()[k] ? [tr('Now it is') + ' ' + fmtMoney(btTargets()[k])] : [], confirm:function(){ var o = Object.assign({}, btTargets()); o[k] = v; btSave({ targets:o }); return bdDone('set the ' + k + ' target to ' + fmtMoney(v), 'settings', null, tr('Target saved.')); } }; };
    var num = function(k){ return tv > 0 ? save(k, tv) : bdAsk(tr('How much must the target be?'), 'money', function(v){ return save(k, v); }); };
    return per ? num(per) : bdAsk(tr('Is that for each day or each month?'), 'text', function(v){ return /month|maand|monat/i.test(v) ? num('monthly') : /da(?:y|ily|g)|tag/i.test(v) ? num('daily') : { text:tr('I did not get that.') }; }, { choices:[['Each day', 'day'], ['Each month', 'month']] }); }
  if((m = q.match(/^(refund|void|undo|cancel|reverse)\s+(?:the\s+|my\s+)?last\s+(?:sale|receipt|transaction)$/) || q.match(/^(refund|void)\s+(?:a\s+|the\s+)?sale$/))){ var ls = bdLastSale(); if(!ls) return { text:tr('There is no sale to refund yet.') }; if(!/last/.test(q)) return bdOpen(tr('Opening your sales. Tap the sale, then Refund.'), openSalesLedgerSheet); if(!saleRefundable(ls).length) return { text:tr('Nothing left to refund on this sale.') };
    var vd = m[1] !== 'refund'; return bdOpen(tr(vd ? 'Opening the last sale to void it. Choose the reason and confirm there.' : 'Opening the refund for the last sale. Choose the items and the reason there.'), function(){ openRefundSheet(ls.id, vd ? 'void' : 'refund'); }, [(ls.receiptNo || '') + ' ' + fmtMoney(ls.total)]); }
  if(/^(?:print|reprint|show|open)\s+(?:me\s+)?(?:the\s+|my\s+)?last\s+(?:receipt|sale|slip)$/.test(q)){ var lr = bdLastSale(); return lr ? bdOpen(tr('Opening the last receipt. Tap Print there.'), function(){ openSaleDetailSheet(lr.id); var b = document.getElementById('sdDoc'); if(b && !/^show/.test(q)) b.click(); }, [(lr.receiptNo || '') + ' ' + fmtMoney(lr.total)]) : { text:tr('There is no sale yet.') }; }
  if((m = q.match(/^(?:give|add|put|apply|take)\s+(?:a\s+)?(?:discount\s+of\s+)?(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)\s*(%|percent)?\s*(?:discount|off)?(?:\s+(?:on|to|for|off)\s+(?:this|the)\s+(?:sale|cart))?$/)) && /discount|\boff\b/.test(q)){
    if(!cartPositiveTotal()) return { text:tr('The cart is empty. Put the products in first, then I take the discount off.') }; var dv = Number(m[1].replace(',', '.')), dk = m[2] ? 'pct' : 'amt';
    return { text:tr('Take') + ' ' + (m[2] ? dv + '%' : fmtMoney(dv)) + ' ' + tr('off this sale?'), lines:[tr('The cart is') + ' ' + fmtMoney(cartPositiveTotal())], confirm:function(){ var ok = dscApply(dk, dv); try{ render(); renderCartBar(); }catch(e){} return ok ? tr('Discount added. The total is now') + ' ' + fmtMoney(cartTotal()) + '.' : tr('That did not work. Nothing was changed.'); } }; }
  if((m = q.match(/^(?:make|create|sell|new|add)\s+(?:a\s+)?(?:new\s+)?(?:gift\s+)?(?:voucher|gift card)(?:\s+(?:of|for|worth))?\s*(?:n\$|\$)?\s*(\d+(?:[.,]\d{1,2})?)?$/))) return bdOpen(tr('Opening Sell a gift voucher.') + (m[1] ? ' ' + tr('The amount is filled in. Check how it was paid, then make it.') : ''), function(){ pwrGiftSell(); var e = document.getElementById('gsA'); if(e && m[1]) e.value = m[1].replace(',', '.'); });

  if((m = t.match(/^(?:send|forward)\s+(.*\b(?:report|statement|statements|figures|books)\b.*\bto\b.+)$/i)) && !/whatsapp/i.test(t) && agMailMatch('email ' + m[1])) return bdOpen(tr('I prepare the email for you.'), function(){ agDockSay('email ' + m[1]); });

  /* ---- the app ---- */
  if(/^(?:set|make|add|give me|create)\s+(?:a\s+)?reminder$|^remind me$/.test(q)) return bdAsk(tr('What must I remind you of, and when?'), 'any', function(v){ return docSmartParse('remind me to ' + v.replace(/^(?:remind me\s+)?(?:to|about|of|that)\s+/i, '')); }, { lines:[tr('For example') + ': call the supplier tomorrow at 9'] });
  if(/^(?:lock(?: the app| pesa| the screen| up)?|log ?out|log me out|sign ?out|sign me out)$/.test(q)) return bdOpen(tr('Log out so nobody else can use Pesa? Confirm it there.'), logout);
  if(/^(?:be quiet|stop talking|stop speaking|mute(?: yourself)?|(?:turn|switch) off (?:the |your )?(?:sound|voice|speech)|do ?n[o']?t speak)$/.test(q)){ aiSave({ speak:false }); agSpeakStop(); return { text:tr('I am quiet now. I answer in writing only.') }; }
  if(/^(?:speak(?: to me| out loud)?|talk to me|unmute|(?:turn|switch) on (?:the |your )?(?:sound|voice|speech)|read (?:it |your answers )?(?:out )?(?:aloud|loud))$/.test(q)){ aiSave({ speak:true }); return { text:tr('I speak my answers out loud from now on.') }; }
  if(/^(?:upload|change|add|set|put(?: in)?|replace)\s+(?:my\s+|our\s+|the\s+|a\s+)?(?:new\s+)?(?:(?:shop|business|company)\s+)?logo$/.test(q)) return bdOpen(tr('Opening Settings at your logo. Tap it and choose the picture.'), function(){ openSettingsSheet(); setTimeout(function(){ var e = document.getElementById('stLogoInput'), d = e; while(d && (d = d.parentElement)) if(d.tagName === 'DETAILS') d.open = true; if(e && e.parentElement) e.parentElement.scrollIntoView({ block:'center' }); }, 350); });
  return null;
}
/* outermost, so "cancel" and the answer reach the open question before the small talk and the page agents */
docSmartParse = (function(orig){ return function(t){ return doFirst(t) || orig.apply(this, arguments); }; })(docSmartParse);
