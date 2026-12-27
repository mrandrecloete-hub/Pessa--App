/* ---- More ways to ask Blaze (2026-12-17) ----
 * The owner asked: "feed it more possible questions or commands liable to the app".
 * Shop owners type fast and in their own words: typos ("invioce", "custmer", "expence"), short forms ("pls", "wat", "yday"),
 * Namibian English ("eish", "how far with sales today", "who still owes me", "capture an expense") and Afrikaans
 * ("hoeveel het ek vandag verkoop", "voeg kliënt Maria by", "maak 'n faktuur vir Maria", "stuur 'n e-pos na ...").
 * bzWords() turns those into the plain commands Blaze already knows. It is only tried when Blaze did not understand the words
 * as typed, and Blaze then says "I read that as: ..." so the owner sees what it did. Names of products, customers and staff are
 * never changed. "how do I ..." and "where do I ..." questions that nothing else answers get the matching help topic and the
 * Blaze command that does it. Nothing here saves or sends: every action still goes through its own Confirm. */
var BZW_TYPO = [
  [/\b(?:pls|plz|plse|plez|asseblief|asb)\b/gi, 'please'], [/\b(?:wat|wht|whta)\b/gi, 'what'], [/\bhw\b/gi, 'how'], [/\bu\b/g, 'you'], [/\bur\b/gi, 'your'],
  [/\b(?:yday|yestday|yesterdy|yestaday|yesteday|yestarday|gister)\b/gi, 'yesterday'], [/\b(?:tday|2day|tdy|vandag)\b/gi, 'today'], [/\b(?:tmrw|tmr|tomoro|tommorow|tomorow|tomorrrow|môre)(?![a-z])/gi, 'tomorrow'],
  [/\b(?:invioce|invoce|inovice|invocie|invoic|invoise|invoce|inviose|faktuur)\b/gi, 'invoice'], [/\b(?:invioces|invoces|fakture)\b/gi, 'invoices'],
  [/\b(?:recipt|reciept|reciet|receit|reseat|kwitansie)\b/gi, 'receipt'], [/\b(?:quatation|qoutation|quotaion|quotasion|kwotasie)\b/gi, 'quotation'], [/\b(?:qoute|quate|qote|quotte)\b/gi, 'quote'],
  [/\b(?:custumer|costumer|custmer|cusomer|customar|kustomer|custommer|cutomer|kli[eë]nt)\b/gi, 'customer'], [/\b(?:custumers|costumers|custmers|kli[eë]nte)\b/gi, 'customers'],
  [/\b(?:suplier|supplyer|suppier|suplyer|supllier|verskaffer)\b/gi, 'supplier'], [/\b(?:supliers|supplyers|verskaffers)\b/gi, 'suppliers'],
  [/\b(?:expence|expens|expanse|expese|expnse|uitgawe)\b/gi, 'expense'], [/\b(?:expences|expanses|uitgawes)\b/gi, 'expenses'],
  [/\b(?:prodcut|prduct|produkt|prodct|porduct)\b/gi, 'product'], [/\b(?:prodcuts|produkte|prducts)\b/gi, 'products'],
  [/\b(?:wastge|wastege|wastag|westage|vermorsing|afval)\b/gi, 'wastage'], [/\b(?:payement|paymnt|pyment|paymet|betaling)\b/gi, 'payment'],
  [/\brecieve\b/gi, 'receive'], [/\brecieved\b/gi, 'received'], [/\b(?:amout|amnt|amont|bedrag)\b/gi, 'amount'], [/\b(?:balence|ballance|balanse|saldo)\b/gi, 'balance'],
  [/\b(?:salery|sallary|salaray|salarie|salaris)\b/gi, 'salary'], [/\b(?:staf|personeel)\b/gi, 'staff'], [/\b(?:employe|emplyee|emploee|werknemer)\b/gi, 'employee'],
  [/\b(?:repot|reprot|raport|verslag)\b/gi, 'report'], [/\b(?:proffit|profet|profitt|wins)\b/gi, 'profit'], [/\b(?:electrisity|electricty|elektrisiteit|krag)\b/gi, 'electricity'],
  [/\b(?:transpot|tranport|vervoer)\b/gi, 'transport'], [/\b(?:messege|mesage|msg|boodskap)\b/gi, 'message'], [/\b(?:emial|emal|epos|e-pos)\b/gi, 'email'],
  [/\b(?:adress|addres|adres)\b/gi, 'address'], [/\b(?:cahnge|chnage|chage|chang|verander)\b/gi, 'change'], [/\b(?:voorraad|stok)\b/gi, 'stock'],
  [/\b(?:kasregister|kassa)\b/gi, 'till'], [/\b(?:datum)\b/gi, 'date'], [/\b(?:prys)\b/gi, 'price'], [/\b(?:hoeveelheid|aantal)\b/gi, 'quantity'],
  [/\b(?:januarie)\b/gi, 'january'], [/\b(?:februarie)\b/gi, 'february'], [/\b(?:maart)\b/gi, 'march'], [/\bmei\b/gi, 'may'], [/\bjunie\b/gi, 'june'], [/\bjulie\b/gi, 'july'],
  [/\baugustus\b/gi, 'august'], [/\boktober\b/gi, 'october'], [/\bdesember\b/gi, 'december']
];
/* whole phrasings, tried after the typos are fixed; each turns into a command Blaze already knows */
var BZW_SAY = [
  // fillers that carry no command
  [/^(?:(?:eish|hey|hi|hallo|haai|yoh|ja|ok|okay|ag|so|boss|blaze|please|now now|nou|net)[\s,!.]+)+/i, ''], [/[\s,]+(?:boss|now now|please|thanks|dankie|asseblief|neh|né|ne|hey)[?!.]*$/i, ''],
  // sales questions
  [/^(?:hoeveel het (?:ek|ons) (.*?)verkoop|how far (?:with|are we with) (?:the )?sales|how much did (?:we|the shop) (?:make|do|take in)|how much (?:money )?(?:came|did we get) in|what are (?:the )?takings|takings|what did (?:we|the shop|i) make|how much is in)\s*(.*)$/i, function(m, a, b){ return 'how much did I sell ' + (String((a || '') + ' ' + (b || '')).trim() || 'today'); }],
  [/^(?:how is|how's|hoe gaan) (?:business|the shop|dit met die winkel|sake)\s*(.*)$/i, function(m, a){ return 'how much did I sell ' + (a || 'today'); }],
  // who owes
  [/^(?:wie skuld (?:my|ons)(?: geld)?|who (?:still )?owes? (?:me|us)(?: money)?|who (?:did not|didn't|has not|hasn't) (?:pay|paid)(?: yet)?|who is (?:still )?owing|list of debtors|debtors)$/i, 'who owes me?'],
  // stock
  [/^(?:(?:wat|what) is (?:min|laag|amper op)(?: op| in)?(?: stock)?|lae stock|what is (?:finished|running out|almost finished|nearly finished|getting low)|what ran out|what must i (?:order|buy)|what do i need to (?:order|buy))$/i, 'what is low on stock?'],
  // customers, suppliers, products: "voeg X by" is Afrikaans word order
  [/^voeg (?:'n |n )?(customer|supplier|product|expense) (.+?) by$/i, 'add $1 $2'], [/^(?:nuwe|new) (customer|supplier|product)\s+(.+)$/i, 'add $1 $2'],
  [/^(?:register|capture|create|put in|enter|load) (?:a |an |the |new |'n )*(customer|supplier|product)\s+(.+)$/i, 'add $1 $2'],
  // invoices and quotes
  [/^(?:maak|skep) (?:'n |n )?invoice (?:vir|aan) (.+)$/i, function(a, x){ return 'make an invoice for ' + bzeAfItems(x); }], [/^(?:maak|skep) (?:'n |n )?(?:quote|quotation) (?:vir|aan) (.+)$/i, function(a, x){ return 'make a quote for ' + bzeAfItems(x); }],
  [/^(?:do|raise|prepare|write|draw up|create|make up|bill) (?:me )?(?:an? |the )?invoice (?:for|to) (.+)$/i, 'make an invoice for $1'], [/^bill (?!me\b)(.+)$/i, 'make an invoice for $1'],
  [/^(?:do|raise|prepare|write|draw up|make up|give) (?:me )?(?:an? |the )?(?:quote|quotation) (?:for|to) (.+)$/i, 'make a quote for $1'], [/^(?:quote|quotation) for (.+)$/i, 'make a quote for $1'],
  // expenses: "capture an expense of 150 for transport", "i spent 80 on airtime", "uitgawe 150 vir vervoer"
  [/^(?:add|capture|book|log|put in|enter|record|teken aan|teken) (?:an? |'n |the )?expense(?: of| van)? (?:n\$\s*)?(\d[\d.,]*) (?:for|on|vir|aan) (.+)$/i, 'add expense $1 for $2'],
  [/^expense (?:n\$\s*)?(\d[\d.,]*) (?:for|on|vir) (.+)$/i, 'add expense $1 for $2'],
  [/^(?:i |we )?(?:spent|spend|used|paid|het) (?:n\$\s*)?(\d[\d.,]*) (?:on|for|vir|aan) (transport|taxi|fuel|petrol|diesel|electricity|water|rent|airtime|data|wages|salary|repairs|maintenance|cleaning|packaging)(?: (?:uitgegee|betaal))?$/i, 'add expense $1 for $2'],
  // till
  [/^(?:open|start|begin) (?:the )?(?:till|cashier|day|shift)(?: (?:with|met))? (?:a )?(?:float of |n\$\s*)?(\d[\d.,]*)(?: float)?$/i, 'open the till with $1 float'],
  [/^maak (?:die )?till oop met (?:n\$\s*)?(\d[\d.,]*)$/i, 'open the till with $1 float'],
  [/^(?:cash ?up|close (?:off )?(?:the )?till|maak (?:die )?till toe)(?:[,\s]+(?:i |we )?(?:counted|count|have|got|het|getel)?)? (?:n\$\s*)?(\d[\d.,]*)(?: getel)?$/i, 'close the till counted $1'],
  // money in from a customer
  [/^(.+?) (?:het|has|have) (?:n\$\s*)?(\d[\d.,]*) (?:betaal|paid)$/i, '$1 paid $2'], [/^(.+?) (?:has|have|just) paid (?:me |us )?(?:n\$\s*)?(\d[\d.,]*)$/i, '$1 paid $2'], [/^(?:payment|betaling) (?:of |van )?(?:n\$\s*)?(\d[\d.,]*) (?:from|van) (.+)$/i, 'record payment $1 from $2'],
  // wastage
  [/^(?:wastage|throw away|throw out|thrown away|gooi weg) (\d[\d.,]*) (.+)$/i, 'record wastage $1 $2'],
  // selling: "verkoop 2 brood"
  [/^verkoop (\d.+)$/i, 'sell $1'],
  // email in Afrikaans: "stuur 'n email na x@y saying ..."
  [/^stuur (?:'n |n )?email (?:aan|na|vir) (\S+@\S+|\u0001\d+\u0001)(?:\s+(?:(?:wat|what) s[eê]|s[eê]|om te s[eê])(?:\s+(.+))?)?$/i, function(m, to, b){ return 'email ' + to + (/\ss[e\u00ea](?:\s|$)/i.test(m) ? ' saying' + (b ? ' ' + b : '') : ''); }],
  // edits and help, in Afrikaans word order
  [/^gaan terug en (.+)$/i, 'go back and $1'], [/^maak dit (.+?) nie (.+)$/i, 'make it $1 not $2'],
  [/^(?:wat kan jy hier doen|wat doen hierdie (?:blad|bladsy))$/i, 'what can you do here'],
  [/^(?:hoeveel |how much )?profit (?:het (?:ek|ons) )?(?:hierdie maand|this month)(?: gemaak)?$/i, 'how much profit this month?'],
  // going places
  [/^(?:take|bring) me to (?:the )?(.+?)(?: page)?$/i, 'open $1'], [/^(?:gaan na|wys my|maak oop) (?:die )?(.+)$/i, 'open $1']
];
var BZW_AF_TIME = [[/\bhierdie week\b/gi, 'this week'], [/\bhierdie maand\b/gi, 'this month'], [/\blaas(?:te)? maand\b/gi, 'last month'], [/\bhierdie jaar\b/gi, 'this year'], [/\bvanoggend\b/gi, 'today']];
function bzWords(text){
  var s = String(text || '').trim(), t = s, said = false, keep = [], tail = '';
  // an email body and addresses are the owner's own words: leave them exactly as typed
  var bm = /@/.test(t) ? t.match(/^(.*?\s(?:saying|that says|which says|wat s[eê]|s[eê]|om te s[eê])\s)([\s\S]+)$/i) : null;
  if(bm){ t = bm[1].replace(/\s+$/, ''); tail = bm[2]; }
  t = t.replace(/\S+@\S+/g, function(a){ keep.push(a); return '\u0001' + (keep.length - 1) + '\u0001'; });
  BZW_TYPO.forEach(function(f){ t = t.replace(f[0], function(w){ var r = f[1]; return /^[A-Z]/.test(w) && w.length > 1 ? r.charAt(0).toUpperCase() + r.slice(1) : r; }); });
  BZW_AF_TIME.forEach(function(f){ t = t.replace(f[0], f[1]); });
  t = t.replace(/\s+/g, ' ').trim();
  for(var i = 0; i < BZW_SAY.length; i++){
    var f = BZW_SAY[i], core = i > 1 ? t.replace(/[?!.]+$/, '') : t, m = core.match(f[0]);
    if(!m) continue;
    var n = typeof f[1] === 'function' ? f[1].apply(null, m) : core.replace(f[0], f[1]);
    if(n !== t){ said = said || i > 1; t = String(n).replace(/\s+/g, ' ').trim(); }
  }
  t = t.replace(/\u0001(\d+)\u0001/g, function(a, k){ return keep[+k]; });
  if(tail) t = t + ' ' + tail;
  return { text:t, changed:t !== s, said:said };
}
/* ---- Everyday questions, answered straight from Pesa's own records (owner, 2026-12-27: "conclude with Pesa until he's perfect for launch").
 * Found by asking 40 ordinary questions with no AI switched on: these were not understood, or opened the wrong page ("is there anything I
 * should worry about" opened About Pesa). They use the same read only look ups the language model uses, so the figures are exact, there is no
 * waiting, and it works offline. Returns null for anything else, so every older answer stays as it was. */
var BZE_AF = { brood:'bread', melk:'milk', suiker:'sugar', eiers:'eggs', rys:'rice', sout:'salt', koffie:'coffee', tee:'tea', vleis:'meat', hoender:'chicken', botter:'butter', kaas:'cheese', meel:'meal', seep:'soap', kerse:'candles', lekkers:'sweets', koeldrank:'cooldrink' };
function bzeProducts(q){
  q = String(q || '').toLowerCase().replace(/^(?:any|some|enough|the|more|die|enige)\s+/, '').replace(/\s+(?:left|in stock|in the shop|on the shelf|today|now|oor|in voorraad)$/, '').trim(); if(q.length < 2) return [];
  var list = (State.products || []).filter(function(p){ return !p.isMock; }), find = function(w){
    var ws = w.replace(/[^a-z0-9\u00c0-\u024f ]+/g, ' ').split(/\s+/).filter(Boolean).map(function(x){ return x.length > 3 ? x.replace(/s$/, '') : x; });
    return !ws.length ? [] : list.filter(function(p){ var n = ' ' + String(p.name || '').toLowerCase() + ' '; return ws.every(function(x){ return n.indexOf(' ' + x) >= 0 || n.indexOf('(' + x) >= 0; }); }); };
  var r = find(q); if(r.length) return r;
  var en = q.split(/\s+/).map(function(x){ return BZE_AF[x] || x; }).join(' '); return en === q ? [] : find(en);
}
/* "Anna vir 5 brood en 2 melk" -> "Anna for 5 bread and 2 milk"; an Afrikaans product name that really is on the stock list stays */
function bzeAfItems(x){
  return String(x).replace(/ vir (?=\d)/i, ' for ').replace(/ en (?=\d)/gi, ' and ').replace(/(\d+ (?:x )?)([a-z]+)/gi, function(a, n, w){ var e = BZE_AF[w.toLowerCase()]; return e && !(State.products || []).some(function(p){ return String(p.name || '').toLowerCase().indexOf(w.toLowerCase()) >= 0; }) ? n + e : a; });
}
function bzeData(name, input){ var o = aiToolRun(name, input); try{ return o && o.text ? JSON.parse(o.text) : {}; }catch(e){ return {}; } }
function bzePeriod(q){ return /\byesterday\b|\bgister\b/.test(q) ? 'yesterday' : /\blast month\b|\bverlede maand\b/.test(q) ? 'last_month' : /\bmonth\b|\bmaand\b/.test(q) ? 'month' : /\bweek\b/.test(q) ? 'week' : /\byear\b|\bjaar\b/.test(q) ? 'year' : 'today'; }
var BZE_PNAME = { today:'today', yesterday:'yesterday', week:'this week', month:'this month', last_month:'last month', year:'this year' };
function bzEveryday(text){
  if(typeof isManagerOrOwner !== 'function' || !State.session || !isManagerOrOwner()) return null;
  var raw = String(text || '').trim(), q = raw.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/^(?:(?:hey|hi|hello|ok|okay|eish|please|pls|blaze|so)[\s,!.]+)+/, '').replace(/[?!.\s]+$/, '').replace(/\s+/g, ' '), m, d, pd = bzePeriod(q), pn = BZE_PNAME[pd];
  if(!q || q.length > 120) return null;
  // sums: "what is 15% of 2340", "830 + 18"
  if((m = q.match(/^(?:what is |what's |whats |how much is |calculate |work out |wat is )?(\d[\d,]*(?:\.\d+)?) ?(?:%|percent|per cent|persent) (?:of|van) (?:n\$ ?)?(\d[\d,]*(?:\.\d+)?)$/))){
    var a1 = Number(m[1].replace(/,/g, '')), b1 = Number(m[2].replace(/,/g, '')); return { text:m[1] + '% of ' + m[2] + ' is ' + String(Math.round(a1 * b1) / 100) + '.' };
  }
  if((m = q.match(/^(?:what is |what's |whats |how much is |calculate |work out |wat is )?([\d.,() ]+(?:(?:\+|-|\*|x|\u00d7|\/|\u00f7|plus|minus|times|divided by)[\d.,() ]+)+)$/))){
    if(/^\d{1,4}[-\/]\d{1,2}([-\/]\d{1,4})?$/.test(m[1].trim())) return null;      // that is a date
    var ex = m[1].replace(/,(?=\d{3})/g, '').replace(/plus/g, '+').replace(/minus/g, '-').replace(/times|x|\u00d7/g, '*').replace(/divided by|\u00f7/g, '/').trim(), v = null; try{ v = aiCalc(ex); }catch(e){ v = null; }
    if(typeof v === 'number' && isFinite(v)) return { text:m[1].trim() + ' = ' + String(Math.round(v * 10000) / 10000) };
  }
  // small talk
  if(/^(?:tell me|give me|say|vertel my) (?:a |another |'?n )?(?:joke|grap|something funny)$/.test(q)) return { text:'Why did the till go to the doctor? It was losing its change. Now, shall we look at yours?' };
  if(/^(?:goeie ?(?:m\u00f4re|more|middag|naand|dag)|hallo|haai|hoe gaan dit(?: met jou)?|hoe gaan(?: dit)?)(?:[, ]+(?:blaze|hoe gaan dit(?: met jou)?))*$/.test(q)) return { text:'Goeie dag! Dit gaan goed, dankie. Waarmee kan ek help?' };
  if(/^(?:what can you do(?: for me)?|what do you do|how can you help(?: me)?|help me|wat kan jy (?:vir my )?doen)$/.test(q)) return { text:'I can do most of the work in Pesa with you. Just ask in your own words.', lines:['Ask: how much did I sell today, who owes me, what must I order, do we still have milk', 'Do: make an invoice for Maria for 3 bread, add expense 150 for transport, add 20 bread to stock', 'I always ask you to confirm before anything is saved or sent.'] };
  if(/^how (?:do|can|could|should) (?:i|we) (?:make|keep|get) (?:my |our |the )?(?:customers?|clients?) (?:more )?(?:happy|happier|satisfied|coming back|come back)$/.test(q)) return { text:'Three things that help most small shops:', lines:['Keep the things people ask for in stock. Ask me: what must I order', 'Greet people by name, and thank your regulars. Ask me: who are my best customers', 'Fix a mistake quickly and politely, and keep your prices clear.'] };
  // products: "do we still have milk", "price of rice", "how much milk is left"
  if((m = q.match(/^(?:do (?:we|i|you) (?:still )?(?:have|got|sell|stock)|(?:have|has) (?:we|i) (?:still )?got|(?:is|are) there (?:still )?(?:any )?|het (?:ons|ek) (?:nog )?)\s*(.+)$/)) && !/\b(?:owe|sales|messages?|invoices?|orders?|customers?|suppliers?|debt|refunds?|expenses?|problems?|anything|something|money|staff|time)\b/.test(m[1])){
    var h = bzeProducts(m[1]); if(h.length) return bzeStock(h);
    if(/^(?:do|have|het)/.test(q) && m[1].split(' ').length <= 3) return { text:'I do not see "' + m[1] + '" in your product list.', lines:['It may be saved under another name, or it is not added yet.'] };
    return null;
  }
  if((m = q.match(/^how (?:much|many) (.+?) (?:is|are|do (?:we|i) have|have (?:we|i) got) ?(?:still )?(?:left|in stock|on the shelf)?$/)) || (m = q.match(/^hoeveel (.+?) (?:is (?:daar|oor)|het (?:ons|ek))(?: nog)?(?: oor)?$/))){ var h2 = bzeProducts(m[1]); return h2.length ? bzeStock(h2) : null; }
  if((m = q.match(/^(?:what(?:'s| is|s) (?:the )?|the )?(?:selling )?price (?:of|for) (?:a |an |the |my |our )?(.+)$/)) || (m = q.match(/^(?:what|how much) (?:does|do|is) (?:a |an |the |my |our )?(.+?) (?:cost|sell for|go for)$/)) || (m = q.match(/^(?:wat kos|prys van) (?:'?n |die )?(.+)$/))){
    var h3 = bzeProducts(m[1]); if(!h3.length) return aiReady() || aiWebOn() || m[1].split(' ').length > 3 ? null : { text:'I do not see "' + m[1] + '" in your product list.', lines:['It may be saved under another name, or it is not added yet.'] };
    return { text:h3.length === 1 ? h3[0].name + ' sells for ' + fmtMoney(h3[0].sellPrice) + '.' : 'Your prices:', lines:h3.length === 1 ? [] : h3.slice(0, 6).map(function(p){ return p.name + ': ' + fmtMoney(p.sellPrice); }).concat(h3.length > 6 ? ['and ' + (h3.length - 6) + ' more'] : []) };
  }
  // money from somebody who is not on the customer list
  if((m = raw.replace(/[.!]+$/, '').match(/^([A-Za-z\u00c0-\u024f' -]{2,40}?) paid (?:me |us )?(?:n\$\s*)?(\d[\d.,]*)(?: (?:in )?cash)?$/i)) && !/^(?:i|we|he|she|they|you|who|ek|ons|hy|sy|customer|please)\b/i.test(m[1])){
    var who = m[1].toLowerCase().trim(); if(!(State.customers || []).some(function(c){ var n = String(c.name || '').toLowerCase(); return n.indexOf(who.split(' ')[0]) >= 0 || who.indexOf(n) >= 0; })) return { text:'I could not find a customer called ' + m[1].trim() + '. Nothing was recorded.', lines:['To add them, say: add customer ' + m[1].trim() + ' 0812345678'] };
  }
  // sales
  if(/^(?:how was|how did) (?:business|sales|the shop|we|it)(?: go| do| doing)? (?:yesterday|last week|last month)$/.test(q) && /yesterday|last month/.test(q)){ d = bzeData('sales_by_period', { period:pd }); return { text:d.numberOfSales ? 'You sold ' + fmtMoney(d.salesAfterRefunds) + ' ' + pn + ', from ' + d.numberOfSales + ' ' + bzeN(d.numberOfSales, 'sale') + '.' : 'No sales were recorded ' + pn + '.', lines:d.numberOfSales ? ['Average sale: ' + fmtMoney(d.averageSale)] : [] }; }
  if(/\b(?:better|worse|more|less|up|down) than (?:last|the previous|previous) (?:week|month)\b/.test(q) && /^(?:did|are|is|do|was|were|how) /.test(q) && !/\b(?:expenses?|spen[dt]|profit|stock)\b/.test(q)){
    d = bzeData('compare_periods', { kind:/month/.test(q) ? 'month' : 'week' }); var up = typeof d.changePercent === 'number' ? d.changePercent : null;
    return { text:up == null ? 'I cannot compare yet: there were no sales in the time before.' : up === 0 ? 'About the same as before.' : up > 0 ? 'Yes, better: sales are up ' + up + '%.' : 'No, sales are down ' + Math.abs(up) + '%.', lines:[d.current + ': ' + fmtMoney(d.currentSales) + ' from ' + d.currentCount + ' ' + bzeN(d.currentCount, 'sale'), d.before + ': ' + fmtMoney(d.beforeSales) + ' from ' + d.beforeCount + ' ' + bzeN(d.beforeCount, 'sale')] };
  }
  if(/^(?:who|which (?:staff|cashier|employee|person)|wie)(?: member)? (?:sold|made|sells|het) (?:the )?(?:most|best|meeste|highest)\b/.test(q) && !/\b(?:owe|bought|customer)\b/.test(q)){
    d = bzeData('sales_by_staff', { period:pd }); if(!d.staff) return { text:'No sales were recorded ' + pn + ', so nobody is ahead yet.' };
    return { text:d.staff[0].name + ' sold the most ' + pn + ': ' + fmtMoney(d.staff[0].total) + '.', lines:d.staff.slice(1, 5).map(function(x){ return x.name + ': ' + fmtMoney(x.total); }) };
  }
  if((m = q.match(/\b(?:paid|pay|paying|payments?|sales?|took|take|came in) (?:by|with|in|on|via|through) (?:a )?(card|cash|wallet|e ?wallet|credit|voucher)\b/)) && /^(?:how|what|hoeveel)/.test(q) && !/ing by month/.test(q)){
    d = bzeData('payment_methods', { period:pd }); var k = /wallet/.test(m[1]) ? 'wallet' : m[1];
    var cnt = null; if(/how many/.test(q)){ var bp = bzPeriod(pd); cnt = bzSalesIn(bp).filter(function(s){ return !s.refundOf && salePayParts(s).some(function(x){ return x.method === k && x.amount > 0; }); }).length; }
    return { text:(cnt == null ? '' : cnt + ' ' + bzeN(cnt, 'sale') + ' ' + pn + ' ' + (cnt === 1 ? 'was' : 'were') + ' paid by ' + k + '. ') + 'Paid by ' + k + ' ' + pn + ': ' + fmtMoney(d[k] || 0) + '.', lines:Object.keys(d).filter(function(x){ return x !== 'period' && x !== 'result' && x !== k; }).map(function(x){ return x.charAt(0).toUpperCase() + x.slice(1) + ': ' + fmtMoney(d[x]); }) };
  }
  if(/^(?:any|were there (?:any )?|how many|show|list|did we have (?:any )?|enige) ?(?:refunds?|returns?|voids?|terugbetalings?)\b/.test(q)){
    d = bzeData('refunds_summary', { period:pd }); return d.refunds || d.voidedSales ? { text:'Yes. ' + pn.charAt(0).toUpperCase() + pn.slice(1) + ': ' + d.refunds + ' ' + bzeN(d.refunds, 'refund') + ' for ' + fmtMoney(d.refundsTotal) + (d.voidedSales ? ', and ' + d.voidedSales + ' voided ' + bzeN(d.voidedSales, 'sale') + ' for ' + fmtMoney(d.voidedTotal) : '') + '.' } : { text:'No refunds or voided sales ' + pn + '.' };
  }
  if(/^(?:how much|what|hoeveel)(?: money| cash)? is (?:there )?in (?:the|my|die) till\b/.test(q)){
    d = bzeData('till_status', {}); if(d.result) return { text:'No till is open right now.', page:'till', label:'Open Till' };
    return { text:'The open till has taken ' + fmtMoney(d.cash) + ' in cash from ' + d.numberOfSales + ' ' + bzeN(d.numberOfSales, 'sale') + '.', lines:['Card: ' + fmtMoney(d.card), 'Wallet: ' + fmtMoney(d.wallet), 'Credit: ' + fmtMoney(d.credit), 'The opening float and cash paid out are not in this figure.'] };
  }
  // is one named product low
  if((m = q.match(/^(?:is|are|is ons|is die)\s+(?:the |my |our |die )?(.+?)\s+(?:running |getting )?(?:low|laag|almost finished|nearly finished|finished|op)(?: (?:on stock|in stock|now|right now|nou))?$/)) && !/^(?:anything|any|something|stock|sales|we|i|iets|voorraad|prices?|profit|money|cash)$/.test(m[1])){
    var lf = docFindProducts(m[1]);
    if(lf.length === 1 && lf[0].stockQty != null){ var lp = lf[0], ln = Number(lp.stockQty) || 0, lw = bzeIsLow(lp);
      return { text:(ln <= 0 ? 'Yes, ' + lp.name + ' is finished.' : (lw ? 'Yes, ' : 'No, ') + lp.name + (lw ? ' is low, ' : ' is not low, ') + ln + ' left.'), page:'tab-stock', label:'Open Stock' }; }
  }
  // what is low: any wording made only of these words, so "is milk low" and "low sales" stay with the other rules
  if(BZE_LOW.test(q) && !/^(?:get|low)\b/.test(q) && BZE_LOWWORDS.test(q)) return bzeLow();
  if(/^(?:what|wat) (?:stock |voorraad )?(?:is|do (?:i|we) have|have (?:i|we) got|het (?:ek|ons)|is daar)(?: (?:in|on))? (?:my |our |the |die )?(?:stock|voorraad|shop|shelves)(?: (?:now|right now|today|nou))?$/.test(q)){
    var sp = bzeCounted(); if(!sp.length) return { text:'You have no products with a stock count yet.', page:'tab-stock', label:'Open Stock' };
    var sz = sp.filter(function(p){ return Number(p.stockQty) <= 0; }).length, sl = sp.filter(bzeIsLow).length - sz;
    return { text:'You have ' + sp.length + ' ' + bzeN(sp.length, 'product') + ' in your stock list.', lines:['Finished: ' + sz, 'Low: ' + sl, 'To see one, ask: do we still have milk'], page:'tab-stock', label:'Open Stock' };
  }
  // stock
  if(/^(?:what|which|wat)(?:'s|s| is| has| things| products| items| are)*(?: is| are| has| have)? (?:finished|sold out|out of stock|run out|ran out|empty|klaar|op)(?: on (?:the|my) shel(?:f|ves)| in (?:the|my) shop)?$/.test(q)){
    d = bzeData('out_of_stock', {}); return d.count ? { text:d.count + ' ' + bzeN(d.count, 'product') + (d.count === 1 ? ' is' : ' are') + ' finished: ' + d.products.slice(0, 8).join(', ') + (d.count > 8 ? ' and ' + (d.count - 8) + ' more' : '') + '.' } : { text:'Nothing is finished. Every product still has stock.' };
  }
  // is anything wrong?
  if(/^(?:is there )?(?:anything|something|any problems?|any issues?)(?: that)? (?:i|we) (?:should|must|need to) (?:worry about|know(?: about)?|look at|check|fix|be worried about)$|^(?:any|are there any|is there any) (?:problems?|issues?|warnings?)(?: today| in (?:the|my) shop)?$|^what (?:should|must) i (?:worry about|look at|check)(?: today)?$|^is everything (?:ok|okay|fine|alright)(?: in (?:the|my) shop)?$/.test(q)){
    var ln = [], o1 = bzeData('out_of_stock', {}), o2 = bzeData('low_stock', {}), o3 = bzeData('customers_owing', {}), o4 = bzeData('alerts_and_notes', {});
    if(o1.count) ln.push(o1.count + ' ' + bzeN(o1.count, 'product') + ' out of stock: ' + o1.products.slice(0, 4).join(', '));
    if(Array.isArray(o2)){ var lw = o2.filter(function(x){ return Number(x.stock) > 0; }); if(lw.length) ln.push('Running low: ' + lw.slice(0, 4).map(function(x){ return x.name + ' (' + x.stock + ' left)'; }).join(', ')); }
    if(o3.total) ln.push('Customers owe you ' + fmtMoney(o3.total));
    (o4.notes || []).filter(function(n){ return n.level !== 'info'; }).slice(0, 3).forEach(function(n){ ln.push(n.title); });
    return ln.length ? { text:'Yes, please look at ' + (ln.length === 1 ? 'this' : 'these') + ':', lines:ln } : { text:'Nothing stands out right now. Stock is fine, and I have no warnings for you.' };
  }
  return null;
}
function bzeN(n, w){ return Number(n) === 1 ? w : w + 's'; }
var BZE_LOW = /\b(?:low|laag|min|running out|almost (?:finished|done|out)|amper (?:klaar|op))\b/;
var BZE_LOWWORDS = /^(?:(?:what|what's|whats|which|wat|watter|is|are|the|my|our|we|i|ons|ek|do|have|has|het|a|any|anything|something|enige|iets|products?|produkte|items?|things?|goods|goed|stock|voorraad|low|laag|min|running|getting|run|out|almost|finished|done|amper|klaar|op|on|in|of|shop|winkel|right|now|nou|today|vandag|list|show|see|check|tell|give|me|please|that|there|daar)(?: |$))+$/;
function bzeCounted(){ return (State.products || []).filter(function(p){ return !p.isMock && !p.isService && p.stockQty != null && isFinite(Number(p.stockQty)); }); }
function bzeIsLow(p){ return Number(p.stockQty) <= (p.lowStock != null ? Number(p.lowStock) : Number(State.settings.lowStockDefault) || 5) || Number(p.stockQty) <= 0; }
function bzeLow(){
  var all = bzeCounted(), low = all.filter(bzeIsLow).sort(function(a, b){ return Number(a.stockQty) - Number(b.stockQty); });
  if(!all.length) return { text:'You have no products with a stock count yet.', page:'tab-stock', label:'Open Stock' };
  if(!low.length) return { text:'Nothing is low on stock right now.' };
  return { text:low.length + ' ' + bzeN(low.length, 'product') + (low.length === 1 ? ' is' : ' are') + ' low on stock:', lines:low.slice(0, 8).map(function(p){ var n = Number(p.stockQty); return p.name + ': ' + (n > 0 ? (Math.round(n * 1000) / 1000) + ' left' : 'finished'); }).concat(low.length > 8 ? ['and ' + (low.length - 8) + ' more'] : []), page:'tab-stock', label:'Open Stock' };
}
/* Blaze offered to open a page and the owner says "yes", "open it" or "open and check": open it. Never answers a Confirm, only opens pages */
var _bzOffer = null, BZE_YES = /^(?:(?:yes|yeah|yep|ja|ok|okay|sure|please|asseblief|go ahead|do|open|show|check|see|look|maak|oop|it|that|this|dit|and|en|me|my|then|now|for|page|blaze)(?:[\s,.!?]+|$))+$/i;
function bzOfferYes(t){
  var o = _bzOffer; if(!o || Date.now() - o.at > 180000 || !BZE_YES.test(String(t || '').trim())) return null;
  _bzOffer = null; return { text:'Opening ' + String(o.label || 'the page').replace(/^Open\s+/, '') + '.', page:o.page, label:o.label, open:true };
}
function bzeStock(h){
  function one(p){ var n = Number(p.stockQty); return p.isService ? p.name + ' is a service, so it has no stock count' : p.stockQty == null || !isFinite(n) ? p.name + ' has no stock count' : n > 0 ? p.name + ': ' + (Math.round(n * 1000) / 1000) + ' in stock' : p.name + ' is finished'; }
  if(h.length === 1){ var n = Number(h[0].stockQty); return { text:(h[0].isService || h[0].stockQty == null ? '' : n > 0 ? 'Yes. ' : 'No. ') + one(h[0]) + '.', lines:['Selling price: ' + fmtMoney(h[0].sellPrice)] }; }
  return { text:'I found ' + h.length + ' that match:', lines:h.slice(0, 6).map(function(p){ return one(p) + ', ' + fmtMoney(p.sellPrice); }).concat(h.length > 6 ? ['and ' + (h.length - 6) + ' more'] : []) };
}
/* small fixes to the words before the older rules read them */
function bzeTidy(t){
  return String(t || '').replace(/^(how much does .+?) still (owe\b)/i, '$1 $2').replace(/^who (?:hasnt|hasn['\u2019]t|has not|didnt|didn['\u2019]t|did not) (?:paid|pay)(?: me| us)?(?: yet)?[?!.]*$/i, 'who owes me?')
    .replace(/^(?:am i|are we|is the shop|maak ek|maak ons) (?:making|losing|make|wins|geld)(?: any)?(?: (?:money|profit|a profit|geld))?(?: (this month|today|this week|this year|hierdie maand))?[?!.]*$/i, function(a, p){ return 'how much profit ' + (/maand/i.test(p || '') ? 'this month' : p || 'this month') + '?'; })
    .replace(/^(.+?) paid (?:me|us) (?:n\$\s*)?(\d[\d.,]*)(?: (?:cash|in cash))?[.!]*$/i, '$1 paid $2').replace(/^((?:i |we )?(?:paid|spent)\b.*?|(?:add|record) .*?expense.*?),? (?:please )?(?:write (?:it|that) down|record (?:it|that)|note (?:it|that) down|skryf dit neer)[.!]*$/i, '$1');
}
/* "how do I ...", "where do I ...": the help topic that fits, the place it opens, and the Blaze command that does it */
var BZW_HOW = /^(?:how (?:do|can|would|should|must) (?:i|we|you|one)|how to|where (?:do|can|must) (?:i|we)|where is|show me how(?: to)?|teach me (?:how )?to|hoe (?:doen|kan|moet) (?:ek|ons)|waar (?:kan|doen|moet) (?:ek|ons))\s+(.+?)[?.!]*$/i;
var BZW_DO = [
  [/\b(?:add|new|create)\b.*\bproduct|\bproduct\b.*\badd/, 'add product Bread price 18 cost 12 stock 20'], [/\b(?:add|new)\b.*\bcustomer/, 'add customer Maria 0812345678'],
  [/\b(?:add|new)\b.*\bsupplier/, 'add supplier Namib Wholesale 0612345678'], [/\b(?:add|record|capture)\b.*\bexpense|\bexpense/, 'add expense 150 for transport'],
  [/\binvoice|\bbill\b/, 'make an invoice for Maria'], [/\bquot/, 'make a quote for Maria'], [/\bpayment|\bpaid\b|\breceive/, 'record payment 200 from Maria'],
  [/\bwast/, 'record wastage 3 Bread expired'], [/\bopen\b.*\btill|\bfloat\b/, 'open the till with 500 float'], [/\bclose\b.*\btill|\bcash ?up/, 'close the till counted 2300'],
  [/\bprice/, 'change price of Bread to 20'], [/\bstock\b.*\b(?:add|more|receive)|\b(?:add|receive)\b.*\bstock/, 'add 10 stock to Bread'], [/\bemail/, 'email name@mail.com saying the order is ready'],
  [/\b(?:change|edit|fix|correct)\b/, 'change yesterday\u2019s fuel expense to N$250'], [/\bsell|\bsale\b/, 'sell 2 bread cash'], [/\bstaff|\bemployee|\bcashier/, 'add staff member Anna cashier']
];
function bzHowAct(text){
  var m = String(text || '').trim().match(BZW_HOW); if(!m) return null;
  var want = bzWords(m[1]).text, hits = [];
  try{ hits = btHelpSearch(want) || []; }catch(e){ hits = []; }
  var low = paLow(want), say = null;
  for(var i = 0; i < BZW_DO.length; i++) if(BZW_DO[i][0].test(low)){ say = BZW_DO[i][1]; break; }
  if(!hits.length && !say) return null;
  var top = hits[0], lines = [];
  if(say) lines.push(tr('Or tell me:') + ' ' + say);
  hits.slice(1, 3).forEach(function(h){ lines.push(tr('Also see:') + ' ' + h.title); });
  if(top && top.run){
    var run = function(){ try{ closeModal(); }catch(e){} try{ top.run(); }catch(e){} }; run._paSelf = true;
    return { text:tr('Here is where to') + ' ' + paLow(top.title) + '. ' + tr('I am opening it for you.') + (say ? ' ' + tr('I can also do it for you: anything that saves waits for your Confirm tap.') : ''), lines:lines, run:run };
  }
  return { text:tr('I can do that for you. Anything that saves waits for your Confirm tap.'), lines:lines };
}

/* ---- email in any words (2026.10.404): every way of asking for an email goes to the Email job, never to the language model ----
 * "send Maria an email", "send this to jo@mail.com", "mail Maria", "emial jo@...", "emails", "e mail", "can you send emails?", Afrikaans. */
var BZW_MAILWORD = /\b(?:e[\s-]?mails?|emial|emal|eamil|emaill|e-?pos|epos|imeil)\b/gi;
function bzMailText(text){
  var s = String(text || '').trim().replace(/[?!.]+$/, ''), t = s.replace(BZW_MAILWORD, 'email');
  try{ var w = bzWords(t); if(w && w.changed && /^email\b/i.test(w.text)) return w.text; }catch(e){}
  if(t !== s.replace(/[?!.]+$/, '') && /^email\b/i.test(t)) return t;
  var lead = /^(?:(?:please|pls|blaze|ok|hey|can you|could you|will you|would you|i want you to|i need you to|asseblief|kan jy)[\s,]+)*/i, body = '', m;
  t = t.replace(lead, '');
  // "can you send emails?", "do you do email", "can you email for me": start the job, it asks who and what
  if(/^(?:send|do|write|handle)?\s*(?:an?\s+)?emails?(?:\s+for\s+me)?$/i.test(t) || /^(?:can|do|are)\s+(?:you|blaze)\s+(?:able to\s+)?(?:send|do|write)\s+(?:an?\s+)?emails?\b/i.test(s.replace(lead, ''))) return 'send an email';
  var at = paEmailIn(t), bm = t.match(/\b(?:saying(?: that)?|that says|to say|and say|telling (?:them|him|her)(?: that| to)?|and tell (?:them|him|her)(?: that)?|about)\s*:?\s+([\s\S]+)$/i);
  if(!bm && at) bm = t.match(/(?:\bknow(?: that)?|\bthat)\s+([\s\S]+)$/i);
  if(bm){ body = bm[1].trim(); t = t.slice(0, bm.index).trim(); }
  var tail = body ? ' saying ' + body : '';
  // "send Maria an email", "send an email to Maria" is already understood; "send Maria a mail"
  if((m = t.match(/^(?:send|write|drop)\s+(.+?)\s+(?:an?\s+)?(?:email|mail|note)$/i))) return 'email ' + m[1] + tail;
  // "mail Maria", "mail jo@mail.com"
  if((m = t.match(/^mail\s+(.+)$/i))) return 'email ' + m[1] + tail;
  // an address with a sending word: "send this to jo@mail.com", "write to jo@mail.com", "let jo@mail.com know"
  if(at && /^(?:send|write|forward|tell|let|notify|inform|message|reply|stuur|skryf)\b/i.test(t)) return 'email ' + at + tail;
  if(/\bemail\b/i.test(t) && /^(?:send|write|forward|stuur|skryf|make|create|prepare|draft)\b/i.test(t)) return 'send an email ' + t.replace(/^.*?\bemail\b/i, '').trim() + tail;
  return null;
}
var BZW_NOMAIL = /\b(?:can(?:no|')?t|cannot|can not|unable to|not able to|do not|don't|am not able)\b[^.]{0,40}\b(?:send|receive|write|access)\b[^.]{0,40}\be-?mails?\b/i;
var BZW_MAILYES = 'Yes, I can send email for you. Tell me who it is for and what it must say, for example: email maria@mail.com saying your order is ready. I show you the email first, and it goes only after you tap Send.';
(function(){
  /* every way of asking for an email reaches the Email job */
  if(typeof agMailMatch === 'function'){
    var mm = agMailMatch;
    agMailMatch = function(t){
      var r = mm(t); if(r){ if(/^(?:me|for me|us|please|now|asb)$/i.test(r.who || '')) r.who = ''; return r; }
      var w = null; try{ w = bzMailText(t); }catch(e){ w = null; }
      return w ? mm(w) : null;
    };
  }
  /* the language model must never tell the owner that Pesa cannot send email: Pesa can, after the owner taps Send */
  if(typeof aiAsk === 'function'){
    var aa = aiAsk;
    aiAsk = function(q, o){
      return Promise.resolve(aa(q, o)).then(function(a){
        if(a && String(a.text || '').length < 400 && BZW_NOMAIL.test(String(a.text || '').slice(0, 220))){ a.text = tr(BZW_MAILYES); a.lines = []; a.notes = []; }
        return a;
      });
    };
  }
  /* only when Blaze did not understand the words as typed: try them in plain command words, and say how they were read */
  if(typeof docSmartParse === 'function'){
    var dsp = docSmartParse;
    docSmartParse = function(t){ var y = bzOfferYes(t); if(y) return y; var r = bzParse(t); _bzOffer = r && r.page && !r.open && !r.confirm && !r.run ? { page:r.page, label:r.label, at:Date.now() } : null; return r; };
    var bzParse = function(t){
      // "how do I ..." is a question about Pesa, not a command: answer it with the page that does it
      var th = null; try{ th = bzThink(t); }catch(e){ th = null; } if(th && !th.say) return paFinish(th); if(th) t = th.say;      // tools/blaze_reason.js
      var ev = null; try{ ev = bzEveryday(t); if(!ev) t = bzeTidy(t); }catch(e){ ev = null; } if(ev) return ev;
      if(BZW_HOW.test(String(t || '').trim())){ var hq = null; try{ if(isManagerOrOwner()) hq = bzHowAct(t); }catch(e){ hq = null; } if(hq && hq.run) return hq; }
      var r = dsp(t);
      if(r && !/^(I did not understand|I am not sure)/.test(r.text || '')) return r;
      var w = null; try{ w = bzWords(t); }catch(e){ w = null; }
      if(w && w.changed && w.text){
        var r2 = null; try{ r2 = dsp(w.text); }catch(e){ r2 = null; }
        if(r2 && !/^(I did not understand|I am not sure)/.test(r2.text || '')){ r2.lines = [tr('I read that as:') + ' ' + w.text].concat((r2.lines || []).filter(function(l){ return !/^I read that as:/.test(l); })); return r2; }
      }
      var h = null; try{ if(isManagerOrOwner()) h = bzHowAct(t); }catch(e){ h = null; }
      return h || r;
    };
  }
  /* a known command in other words goes to the agents, not to the language model */
  if(typeof agentBlazeJob === 'function'){
    var bj = agentBlazeJob;
    agentBlazeJob = function(t){
      try{ if(bzThink(t)) return false; }catch(e){}
      try{ if(bzEveryday(t) || bzeTidy(t) !== String(t || '')) return false; }catch(e){}
      try{ if(BZW_HOW.test(String(t || '').trim()) && isManagerOrOwner()){ var hq = bzHowAct(t); if(hq && hq.run) return false; } }catch(e){}
      try{ var w = bzWords(t); if(w.changed && isManagerOrOwner() && (w.said || paFirst(w.text, paLow(w.text).replace(/[?!.]+$/, '')))) return false; }catch(e){}
      return bj(t);
    };
  }
})();
