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
  [/^(?:maak|skep) (?:'n |n )?invoice (?:vir|aan) (.+)$/i, 'make an invoice for $1'], [/^(?:maak|skep) (?:'n |n )?(?:quote|quotation) (?:vir|aan) (.+)$/i, 'make a quote for $1'],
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
    docSmartParse = function(t){
      // "how do I ..." is a question about Pesa, not a command: answer it with the page that does it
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
      try{ if(BZW_HOW.test(String(t || '').trim()) && isManagerOrOwner()){ var hq = bzHowAct(t); if(hq && hq.run) return false; } }catch(e){}
      try{ var w = bzWords(t); if(w.changed && isManagerOrOwner() && (w.said || paFirst(w.text, paLow(w.text).replace(/[?!.]+$/, '')))) return false; }catch(e){}
      return bj(t);
    };
  }
})();
