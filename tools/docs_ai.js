/* ============================== DOCUMENTS FROM THE ASSISTANT ==============================
 * "quote 5 sugar and 2 bread for Maria", "invoice for Maria: 3 milk", "sales report for last month",
 * "payment reminder for John", "write a letter to John about the late delivery".
 * Prices and balances always come from the shop records, never from the AI. Nothing is saved before the owner confirms.
 * Blaze only drafts the wording of a letter, which the owner reads and edits. Wording avoids dashes on purpose. */
/** one product from a short name: the whole name inside the text, else every word of the text found in one product's name. Several matches set docPick.many so the caller can ask which one. */
function docPick(text){
  docPick.many = null;
  var t = String(text || '').trim(), hit = agentFindProduct(t); if(hit) return hit;
  var f = docFindProducts(t);
  if(f.length === 1) return f[0];
  if(f.length > 1){ docPick.many = f.slice(0, 5).map(function(x){ return x.name; }); }
  return null;
}
function docFindProducts(name){
  var q = String(name || '').toLowerCase().trim(), all = State.products || [];
  if(!q) return [];
  var forms = [q]; if(/s$/.test(q) && q.length > 3) forms.push(q.slice(0, -1));
  var low = function(p){ return String(p.name || '').toLowerCase(); };
  var exact = all.filter(function(p){ return forms.indexOf(low(p)) >= 0; });
  if(exact.length) return exact.slice(0, 1);
  return all.filter(function(p){ return forms.some(function(f){ return f.split(/\s+/).every(function(w){ return (' ' + low(p)).indexOf(' ' + w) >= 0; }); }); });
}
function docItems(list){
  var out = { items:[], problems:[], ask:[], bad:[] };
  var raw0 = String(list || '').replace(/((?:\bx|×|\*)\s*\d+)\s+(?=[A-Za-z])/gi, '$1, ');   /* "bread x 5 milk x 2" */
  if(!/[,;+]|\band\b/i.test(raw0) && /^\d+\s+\S+.*\s\d+\s+\S/.test(raw0)) raw0 = raw0.replace(/(\S+)\s+(?=\d+\s+[A-Za-z])/g, function(a, w){ return /^(?:at|@|for|n\$)$/i.test(w) ? a : w + ', '; });   /* not inside "10 rice at 43 each" */   /* "2 bread 3 milk" */
  raw0.split(/\s*(?:,|;|\+|\band\b)\s*/i).forEach(function(part){
    if(!part) return;
    var pr = part.match(/^(?:(\d+)\s*(?:x\s+|×\s*)?)?(.+?)\s+(?:at|@)\s*(?:n\$|nad\s*|\$)?\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:each|per \w+|an hour))?$/i), lump = pr ? null : part.match(/^(?:for\s+)?(?:n\$|nad\s*|\$)\s*(\d+(?:\.\d{1,2})?)\s+(?:for\s+)?(.+)$/i);
    if(pr || lump){
      var pq = pr && pr[1] ? parseInt(pr[1], 10) : 1, pn = (pr ? pr[2] : lump[2]).trim(), price = Number(pr ? pr[3] : lump[1]), known = docFindProducts(pn);
      if(pq > 0 && pn){ out.items.push({ productId:known.length === 1 ? known[0].id : null, desc:known.length === 1 ? known[0].name : pn.charAt(0).toUpperCase() + pn.slice(1), qty:pq, unitPrice:price }); return; }
    }
    var m = part.match(/^(\d+)\s*(?:x\s+|×\s*|units? of |of )?(.+)$/i), qty = m ? parseInt(m[1], 10) : 1, name = (m ? m[2] : part).trim();
    if(!m){
      /* the quantity after the name: "bread x 5", "milk x5", "eggs * 2", "bread: 5", or "bread 5" when the whole text is not a product */
      var t1 = part.match(/^(.*?[A-Za-z].*?)\s*(?:x|×|\*|:)\s*(\d+)$/i) || (docFindProducts(part.trim()).length ? null : part.match(/^(.*?[A-Za-z].*?)\s+(\d+)$/));
      if(t1){ name = t1[1].trim(); qty = parseInt(t1[2], 10); }
    }
    var f = docFindProducts(name);
    if(!f.length){ var bare = name.replace(/^(?:bags?|bottles?|loaf|loaves|cartons?|trays?|box|boxes|packs?|packets?|cans?|tins?|units?|pieces?)\s+(?:of\s+)?/i, ''); if(bare !== name){ f = docFindProducts(bare); name = bare; } }
    if(f.length === 1 && qty > 0) out.items.push({ productId:f[0].id, desc:f[0].name, qty:qty, unitPrice:Number(f[0].sellPrice) || 0 });
    else if(f.length > 1) out.bad.push({ name:name, qty:qty, options:f.slice(0, 6).map(function(p){ return p.name; }) }), out.ask.push({ name:name, options:f.slice(0, 6).map(function(p){ return p.name; }) }), out.problems.push(name + ': which one? ' + f.slice(0, 5).map(function(p){ return p.name; }).join(', '));
    else out.bad.push({ name:name, qty:qty }), out.problems.push(name + ': not in your stock list');
  });
  return out;
}
function docCustomer(name){
  var q = String(name || '').toLowerCase().trim(), all = State.customers || [];
  var exact = all.filter(function(c){ return String(c.name || '').toLowerCase() === q; });
  if(exact.length === 1) return { one:exact[0] };
  var some = all.filter(function(c){ return (' ' + String(c.name || '').toLowerCase()).indexOf(' ' + q) >= 0; });
  return some.length === 1 ? { one:some[0] } : { several:some };
}
function docContact(c){ return c ? [c.phone, c.email].filter(Boolean).join(', ') : ''; }
function docSaveQuote(name, cust, items, more){
  var n = State.settings.quoteNextNumber || 1, number = 'QUO-' + String(n).padStart(4, '0');
  var data = { billToName:name, billToContact:docContact(cust), customerId:cust ? cust.id : null, items:items, total:btItemsTotal(items), notes:'', validUntil:'',
    number:number, status:'open', dateStr:todayKey(), createdAt:new Date().toISOString(), createdBy:State.session ? State.session.name : '' };
  Object.assign(data, more || {});
  var d = refs.quotes.doc(); d.set(data); btSave({ quoteNextNumber:n + 1 });
  logAudit('create', 'quote', d.id, 'Pesa AI Assistant created quote ' + number + ' for ' + name + ', ' + fmtMoney(data.total) + ' at the owner request');
  return { id:d.id, data:data };
}
/** pulls "due in 14 days", "note: thank you", "paid N$100" off the end of an invoice request */
function docInvoiceExtras(text){
  var t = String(text || '').replace(/[\s,;]*(?:please|thanks|thank you)\s*$/i, ''), ex = { due:0, note:'', received:null };
  t = t.replace(/[,;]?\s*(?:and\s+)?(?:already\s+)?(?:paid|received|they paid|deposit(?: of)?)\s+(?:n\$|\$|nad\s*)?(\d+(?:\.\d+)?)\b/i, function(_, n){ ex.received = +n; return ''; });
  t = t.replace(/[,;]?\s*(?:and\s+)?(?:due|payable|to be paid|pay)\s+(?:in|within)\s+(\d{1,3})\s+days?\b/i, function(_, n){ ex.due = Math.min(365, +n); return ''; });
  t = t.replace(/[,;]?\s*(?:and\s+)?(?:note|notes)\s*[:=]?\s*(.+)$/i, function(_, n){ ex.note = n.trim().replace(/[.]+$/, ''); return ''; });
  ex.text = t.replace(/\s+/g, ' ').replace(/[,;]\s*$/, '').trim();
  return ex;
}
/** finds a customer whose name is written anywhere in the text (longest name first) and returns it with the text before and after it */
function docFindCustomerIn(text){
  var low = String(text || '').toLowerCase(), best = null;
  (State.customers || []).forEach(function(c){ var n = String(c.name || '').toLowerCase().trim(); if(n.length > 1){ var i = low.indexOf(n); if(i > -1 && (!best || n.length > best.n.length)) best = { c:c, n:n, i:i }; } });
  return best ? { c:best.c, before:String(text).slice(0, best.i), after:String(text).slice(best.i + best.n.length) } : null;
}
/** any natural wording of an invoice or quote that names a customer and says what is on it: "bill Jane for 3 bread", "invoice Jane 2 bread 3 milk" */
function docSaleFallback(t){
  var kind = /\b(quote|quotation)\b/i.test(t) ? 'quote' : (/\b(invoice|bill)\b/i.test(t) ? 'invoice' : '');
  if(!kind || /^(how|where|what|why|when|can i|explain|tell me|show me how)\b/i.test(t)) return null;
  var f = docFindCustomerIn(t); if(!f) return null;
  var rest = String(f.after).replace(/^[\s,:;\-]*(?:with|for|containing|of|including|and)?\s*/i, '').replace(/[\s,;]*(?:please|thanks|thank you)\s*$/i, '').trim();
  if(!rest || !/[A-Za-z0-9]/.test(rest)) return null;
  return docSaleDocument(kind, f.c.name, rest);
}
function docSaleDocument(kind, custName, list, more){
  more = more || {};   /* details the owner gave one by one: contact, tin, date, due, notes, received, valid */
  var e1 = docInvoiceExtras(list), e2 = docInvoiceExtras(custName), ex = { due:e1.due || e2.due, note:e1.note || e2.note, received:e1.received != null ? e1.received : e2.received };
  list = e1.text; custName = e2.text;
  var mN = String(list).trim().match(/^(?:any\s+)?(\d{1,3}|all(?:\s+(?:of\s+)?(?:my|the))?)\s+(?:different\s+|random\s+|of my\s+)?(?:products?|items?|stock items?)(?:\s+from\s+(?:my\s+)?stock)?$/i), found, nNote = '';
  if(mN){
    var wantAll = /^all/i.test(mN[1]), want = wantAll ? 200 : Math.min(200, +mN[1]), pool = (State.products || []).filter(function(p){ return Number(p.sellPrice) > 0 && (p.stockQty == null || Number(p.stockQty) > 0); }).sort(function(a, b){ return String(a.name || '').localeCompare(String(b.name || '')); });
    if(!pool.length) return { text:'You have no products in stock with a price yet, so I could not pick any for the ' + kind + '.' };
    found = { problems:[], items:pool.slice(0, want).map(function(p){ return { desc:p.name || '', qty:1, unitPrice:Number(p.sellPrice) || 0, productId:p.id }; }) };
    nNote = wantAll ? 'You asked for all products, so I took every product in stock that has a price (up to 200), 1 of each. Check them before you confirm.' : found.items.length < want ? 'You only have ' + found.items.length + ' products in stock, so I used all of them.' : 'You did not name the products, so I took the first ' + found.items.length + ' in stock (A to Z), 1 of each. Check them before you confirm.';
  } else found = docItems(list);
  if(found.problems.length) return { text:'I could not make the ' + kind + ' yet. Please check these. For something that is not in stock, say it with a price, for example: 2 milk at 20.', lines:found.problems, ask:found.ask };
  if(!found.items.length) return { text:'Tell me what to put on it, for example: ' + kind + ' 2 bread and 1 milk for Maria.' };
  var c = docCustomer(custName);
  if(c.several && c.several.length > 1) return { text:'Several customers match ' + custName + '. Which one?', lines:c.several.slice(0, 6).map(function(x){ return x.name; }) };
  var name = c.one ? c.one.name : custName.replace(/\b\w/g, function(x){ return x.toUpperCase(); });
  var lines = found.items.map(function(i){ return i.qty + ' x ' + i.desc + ' at ' + fmtMoney(i.unitPrice) + ' = ' + fmtMoney(i.qty * i.unitPrice); });
  lines.push('Total ' + fmtMoney(btItemsTotal(found.items)));
  if(nNote) lines.unshift(nNote);
  var contact = more.contact != null ? more.contact : docContact(c.one), notes = more.notes != null ? more.notes : (ex.note || ''), received = more.received != null ? more.received : ex.received, dateKey = more.date || todayKey();
  var form = { billToName:name, billToContact:contact, billToTin:more.tin || '', validUntil:more.valid || '', customerId:c.one ? c.one.id : null, notes:notes, items:found.items.map(function(i){ return { id:uid(), desc:i.desc, qty:i.qty, unitPrice:i.unitPrice, productId:i.productId || null }; }) };
  if(kind === 'quote') return { draft:form, text:'Save this quote for ' + name + '?', lines:lines, confirm:function(){
    var s = docSaveQuote(name, c.one, found.items, { billToContact:contact, notes:notes, validUntil:more.valid || '' });
    setTimeout(function(){ closeModal(); setTimeout(function(){ openQuoteView(s.id, s.data); }, 250); }, 300);
    return 'Quote ' + s.data.number + ' saved. Opening it now.';
  } };
  /* "due in 10 days" counts from the invoice date, not from today (2026-12-20: an invoice dated a month ahead had a due date before it) */
  var dueD = ex.due ? new Date(new Date(dateKey + 'T12:00:00').getTime() + ex.due * 86400000) : null, dueKey = more.due || (dueD ? todayKey(dueD) : '');
  var ahead = btDiffDays(todayKey(), dateKey);
  if(ahead > 7) lines.push('Check the invoice date: ' + fmtDateNice(dateKey) + ' is ' + ahead + ' days from today. Change it before you confirm if that is not right.');
  else if(ahead < -31) lines.push('Check the invoice date: ' + fmtDateNice(dateKey) + ' is ' + (-ahead) + ' days ago.');
  if(dueKey && dueKey < dateKey) lines.push('Check the dates: the due date ' + fmtDateNice(dueKey) + ' is before the invoice date ' + fmtDateNice(dateKey) + '.');
  if(ex.due && !more.due) lines.push('Due in ' + ex.due + ' days, on ' + fmtDateNice(dueKey)); else if(dueKey) lines.push('Due on ' + fmtDateNice(dueKey));
  if(notes) lines.push('Note: ' + notes);
  if(received != null) lines.push('Received ' + fmtMoney(received));
  return { draft:form, text:'Create invoice for ' + name + ' and finish it (save it, make the PDF and get it ready to send)?', lines:lines, confirm:function(){
    var draft = { number:docNumberNext('INV', true), servedBy:servedByName({}), billToName:name, billToContact:contact, billToTin:more.tin || '', dateStr:dateKey, dueDateStr:dueKey, notes:notes,
      received:received, items:found.items.map(function(i){ return { id:uid(), desc:i.desc, qty:i.qty, unitPrice:i.unitPrice, productId:i.productId || null }; }) };
    var cid = c.one ? c.one.id : null;
    commitInvoiceNumber(draft, 'invoice', cid);
    try{ logAudit('create', 'invoice', draft.number, 'Pesa AI Assistant created invoice ' + draft.number + ' for ' + name + ', ' + fmtMoney(btItemsTotal(found.items)) + ' at the owner request'); }catch(e){}
    setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishInvoice(draft, cid); }, 250); }, 300);
    return 'Invoice ' + draft.number + ' is saved. Getting the PDF ready now.';
  } };
}
/** the PDF step of a finished invoice: preview and Download as, then the Send invoice screen. The invoice is already saved, so cancelling loses nothing. */
function docFinishInvoice(draft, cid){
  Promise.resolve(ensureJsPDF()).then(function(ready){
    var doc = ready ? buildInvoicePdf(draft) : null;
    if(!doc){ toast(tr('Invoice') + ' ' + draft.number + ' ' + tr('is saved in Invoices. The PDF engine could not load, so open it there to download or send it when you are online.')); return; }
    return saveGeneratedPdf(doc, 'invoice-' + draft.number + '.pdf').then(function(ok){
      if(ok){ toast(tr('Invoice downloaded')); openInvoiceReadySheet(draft, cid); }
      else toast(tr('Invoice') + ' ' + draft.number + ' ' + tr('is saved in Invoices. Open it there any time to download or send it.'));
    });
  }).catch(function(){ toast(tr('Invoice') + ' ' + draft.number + ' ' + tr('is saved in Invoices.')); });
}
/** a report made to the end: the PDF is built and the preview and Download as screen open, no extra page to find */
function docFinishPdf(title, sub, build, filename){
  Promise.resolve(ensureJsPDF()).then(function(ready){
    var doc = ready ? build() : null;
    if(!doc){ openRecordDocSheet(title, sub, build, filename); toast(tr('Could not make the PDF yet. Tap Download when you are online.')); return; }
    return saveGeneratedPdf(doc, filename).then(function(ok){ if(ok) toast(tr('Downloaded')); });
  }).catch(function(){ openRecordDocSheet(title, sub, build, filename); });
}
/* any wording that asks for a sales report is answered here, so it never waits for the AI */
function docReportRequest(q){
  if(!/\breport\b/.test(q) || /\b(stock|staff|work|vat|tax|till|profit|loss|expenses?|customers?|suppliers?|risk|refunds?|letter)\b/.test(q)) return null;
  if(!/^(please\s+|can you\s+|could you\s+)?(make|create|prepare|generate|print|download|do|give|get|draw|write|i want|i need|report|(a\s+|the\s+)?(sales|daily|weekly|monthly|yearly|business)\s+report)\b/.test(q)) return null;
  var rest = q.replace(/\b(please|can|could|you|make|create|prepare|generate|print|download|do|give|get|draw|write|i|want|need|me|my|a|an|the|new|sales?|business|report|for|of|on|from|pdf|shop|all|this|now)\b/g, ' ').replace(/\s+/g, ' ').trim();
  var months = ['january','february','march','april','may','june','july','august','september','october','november','december'], mi = months.indexOf(rest), rg = null;
  if(mi >= 0){ var now = new Date(), y = now.getFullYear() - (mi > now.getMonth() ? 1 : 0), end = new Date(y, mi + 1, 0); rg = { from:todayKey(new Date(y, mi, 1)), to:todayKey(end > now ? now : end) }; }
  else if(/^(|today|todays|today's|daily|yesterday|yesterdays|yesterday's|week|weekly|month|monthly|last month|last months|last month's|year|yearly)$/.test(rest)) rg = docReportRange(rest);
  if(!rg) return { text:'Which period should the report cover?', lines:['For example: report for today, report for this week, report for last month, or report for November.'] };
  return { text:'Make the report from ' + fmtDateNice(rg.from) + ' to ' + fmtDateNice(rg.to) + ' and get the PDF ready?', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishPdf(tr('Report'), fmtDateNice(rg.from) + ' · ' + fmtDateNice(rg.to), function(){ return buildReportPdfForRange(rg.from, rg.to); }, 'report-' + rg.from + '-to-' + rg.to + '.pdf'); }, 250); }, 300);
    return 'Making the report now.';
  } };
}
function docReportRange(q){
  var now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), from = new Date(y, m, 1), to = now;
  if(/yesterday/.test(q)){ from = to = new Date(y, m, d - 1); }
  else if(/today|daily/.test(q)){ from = now; }
  else if(/week/.test(q)){ from = new Date(y, m, d - 6); }
  else if(/last month/.test(q)){ from = new Date(y, m - 1, 1); to = new Date(y, m, 0); }
  else if(/year/.test(q)){ from = new Date(y, 0, 1); }
  return { from:todayKey(from), to:todayKey(to) };
}
function docLetterTemplate(kind, name, cust, topic){
  var me = senderIdentity().name, today = fmtDateNice(new Date());
  if(kind === 'reminder') return ['Dear ' + name + ',', '',
    'This is a friendly reminder from ' + me + ' that your account has an outstanding balance of ' + fmtMoney(cust.balance || 0) + ' as of ' + today + '.', '',
    'Please settle it at your earliest convenience. If you have already paid, thank you, and please ignore this letter.', '', 'Kind regards,', me].join('\n');
  return [today, '', 'Dear ' + name + ',', '', topic ? 'I am writing to you about ' + topic.replace(/\.$/, '') + '.' : '', '', 'Kind regards,', me].join('\n');
}
function docNoticeTemplate(kind, to, topic){
  var me = senderIdentity().name, today = fmtDateNice(new Date()), head = kind.toUpperCase(), t = topic.replace(/\.$/, '');
  var lines = [head, today, '', to ? 'To: ' + to : '', 'From: ' + me, '', t.charAt(0).toUpperCase() + t.slice(1) + '.', '', 'Please contact us if you have any questions.', '', me];
  if(kind === 'policy') lines.push('', 'This policy is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.');
  return lines.filter(function(x, i, a){ return !(x === '' && a[i - 1] === ''); }).join('\n');
}
function docPdf(text){
  var C = getJsPDF(), doc = newPdfDoc(C, { unit:'mm', format:'a4' }), h = drawDocHeader(doc), y = h.y + 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
  doc.splitTextToSize(String(text || ''), h.contentW).forEach(function(line){
    if(y > h.limit){ doc.addPage(); y = pdTop(doc, 16); doc.setFont('helvetica', 'normal'); doc.setFontSize(11); }
    doc.setTextColor(20, 30, 26); doc.text(line, h.margin, y); y += 6;
  });
  return doc;
}
/* an attached text or Word document: open it to read, edit by hand or ask Blaze to change it */
function docAttachedRequest(q){
  q = String(q || '').toLowerCase().replace(/[?!.]+$/, '');
  var text = (typeof _ai !== 'undefined' && _ai.doc) || ''; if(!text || !_ai.docText) return null;
  if(!/\b(document|doc|file|attachment|attached|letter|word file)\b/.test(q)) return null;
  var m = q.match(/\b(open|edit|show|read|change|fix|improve|rewrite|reword|shorten|proofread|correct|summari[sz]e|translate|tidy|polish)\b/); if(!m) return null;
  if(/^(how|where|what|why|can i|explain)\b/.test(q) && !/\b(my|the|this|attached)\b/.test(q)) return null;
  var v = m[1], instr = '';
  if(/summari[sz]e/.test(v)) instr = 'Summarise it in five short bullet points';
  else if(v === 'shorten') instr = 'Make it shorter';
  else if(/^(fix|proofread|correct)$/.test(v)) instr = 'Fix spelling and grammar only';
  else if(/^(improve|polish|tidy|rewrite|reword)$/.test(v)) instr = 'Improve the wording and keep the meaning';
  else if(v === 'translate'){ var l = (q.match(/\b(?:to|into)\s+(afrikaans|german|english|oshiwambo|portuguese|french)\b/) || [])[1]; instr = l ? 'Translate it to ' + l : ''; }
  var name = _ai.docName || 'Document';
  return { text:'I opened ' + name + '. You can edit the words yourself' + (aiReady() ? ' or ask Blaze to change it. Blaze reads the first part of a long document.' : '. Turn on Blaze to have it changed for you.'), open:true, run:function(){ openLetterSheet(name, text, '', instr); } };
}
/* ---- actions by talking: customers, payments, a sale of several items, checkout, price changes, write offs ---- */
var _docPriceUndo = null;
function docFindCustomer(text){
  var q = String(text || '').toLowerCase(), best = null;
  (State.customers || []).forEach(function(c){ var n = String(c.name || '').toLowerCase().trim(); if(n && q.indexOf(n) > -1 && (!best || n.length > String(best.name).length)) best = c; });
  if(best) return best;
  var hits = (State.customers || []).filter(function(c){ var f = String(c.name || '').toLowerCase().split(/\s+/)[0]; return f.length > 2 && new RegExp('\\b' + f.replace(/[^a-z0-9]/g, '') + '\\b').test(q); });
  return hits.length === 1 ? hits[0] : null;
}

/* ---- Blaze fills in the profile and fetches lists for download or print ---- */
var DOC_PROFILE_FIELDS = [
  ['myname', /^(?:own\s+|personal\s+)?name$/, 'me', 'name', 'your own name'],
  ['myphone', /^(?:own\s+|personal\s+)?(?:phone|cell|mobile)(?:\s*(?:number|no\.?))?$|^(?:own\s+|personal\s+)?number$/, 'me', 'phone', 'your own phone number'],
  ['vat', /\bvat(?:\s*(?:number|no\.?|reg(?:istration)?))?/, 'company', 'vatNumber', 'VAT number'],
  ['reg', /\b(?:bipa|registration|reg)\s*(?:number|no\.?)?/, 'company', 'regNumber', 'registration number'],
  ['email', /\b(?:business\s+|company\s+|shop\s+)?e-?mail(?:\s*address)?/, 'company', 'email', 'business email'],
  ['phone', /\b(?:business\s+|company\s+|shop\s+)?(?:phone|telephone|cell|mobile|contact)(?:\s*(?:number|no\.?))?/, 'company', 'phone', 'business phone'],
  ['town', /\btown|city\b/, 'company', 'town', 'town'],
  ['region', /\bregion\b/, 'company', 'region', 'region'],
  ['address', /\b(?:physical\s+|business\s+|shop\s+)?address/, 'company', 'address', 'physical address'],
  ['trading', /\btrading\s+name/, 'company', 'tradingName', 'trading name'],
  ['slogan', /\b(?:slogan|tagline)/, 'settings', 'businessSlogan', 'slogan'],
  ['name', /\b(?:shop|business|company)\s+name|\bname of (?:my|the) (?:shop|business|company)/, 'both', 'companyName', 'business name']
];
/* the profile field a label stands for, or null */
function docProfileField(label){
  label = String(label || '').toLowerCase().trim();
  return DOC_PROFILE_FIELDS.filter(function(f){ return f[1].test(label) && label.replace(f[1], '').replace(/\b(my|our|the|new|business|company|shop)\b/g, '').trim() === ''; })[0] || null;
}
function docProfileRequest(raw){
  var t = String(raw || '').trim().replace(/[.!]+$/, '');
  var cm = t.match(/^(?:please\s+)?call me\s+(.+)$/i); if(cm) t = 'my name is ' + cm[1];
  var q = t.toLowerCase();
  if(!q || /^(how|where|what|why|when|who|can i|could|explain|is|are|do i|does)\b/.test(q) && !/^what is my\b/.test(q)) return null;
  var co = State.company || {}, st = State.settings || {};
  // read back
  if(/^(?:show|what is|what's|read|tell me)\s+(?:me\s+)?(?:my|the)\s+(?:company|business|shop)\s+(?:details|profile|info|information)$/.test(q) || /^(?:my\s+)?(?:company|business)\s+(?:details|profile)$/.test(q)){
    var ls = [['Business name', co.companyName || st.shopName], ['Trading name', co.tradingName], ['Registration number', co.regNumber], ['VAT number', co.vatNumber], ['Address', co.address], ['Town', co.town], ['Region', co.region], ['Phone', co.phone], ['Email', co.email], ['Slogan', st.businessSlogan]].filter(function(r){ return r[1]; }).map(function(r){ return r[0] + ': ' + r[1]; });
    return { text: ls.length ? 'Your company details:' : 'No company details are filled in yet. Tell me, for example: my business phone is 0811234567.', lines: ls };
  }
  if(!/^(?:please\s+)?(?:set|update|change|save|fill|fill in|add|put|make)\b|\b(?:is|to|=|:)\s*\S/.test(q)) return null;
  if(!/\b(my|our|the)\b|\b(?:vat|email|phone|address|slogan|tagline|town|region|name)\b/.test(q)) return null;
  // find "field (is|to|:) value" pairs, split on commas, semicolons, new lines or " and my "
  var parts = t.replace(/^(?:please\s+)?(?:set|update|change|save|fill in|fill|add|put)\s+(?:up\s+)?(?:my|our|the)?\s*(?:company|business|shop)?\s*(?:profile|details|information|info)?\s*[:\-]?\s*/i, function(m){ return /(?:profile|details|info)/i.test(m) ? '' : m; }).split(/\s*(?:;|\n|,\s*(?=(?:my|our|the)?\s*(?:vat|reg|e-?mail|phone|cell|mobile|town|city|region|address|slogan|tagline|trading|business|shop|company|bipa)))|\s+and\s+(?=(?:my|our|the)\s)/i).filter(Boolean);
  var found = [];
  parts.forEach(function(seg){
    var mm = seg.match(/^(?:set|update|change|save|fill in|fill|add|put|make)?\s*(?:my|our|the)?\s*(.+?)\s*(?:\bis\b|\bto\b|=|:)\s*(.+)$/i);
    if(!mm){
      var seg2 = seg.trim().toLowerCase();
      for(var j = 0; j < DOC_PROFILE_FIELDS.length; j++){
        var g = DOC_PROFILE_FIELDS[j], hit = seg2.match(g[1]);
        if(hit && hit.index === 0){ var rest = seg.trim().slice(hit[0].length).trim(); if(rest){ found.push({ f:g, v:rest }); return; } }
      }
      return;
    }
    var label = mm[1].toLowerCase(), val = mm[2].trim().replace(/^["'“]|["'”]$/g, '');
    if(!val) return;
    var f = docProfileField(label); if(f) found.push({ f:f, v:val });
  });
  if(!found.length) return null;
  return docProfileSave(found);
}
/* checks the values and gives the question to confirm; Blaze's own question for a missing value ends here too */
function docProfileSave(found){
  var role = typeof secRoleNow === 'function' ? secRoleNow() : 'owner';
  var hasCo = found.some(function(x){ return x.f[2] !== 'me'; });
  if(hasCo && role !== 'owner' && role !== 'manager') return { text:'Only the owner or a manager can change the company details.' };
  if(found.some(function(x){ return x.f[2] === 'me'; }) && !(State.session && State.session.userId)) return { text:'Sign in first, then I can update your own name and phone.' };
  var bad = null;
  found.forEach(function(x){
    if(x.f[0] === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.v)) bad = x.v + ' does not look like an email address.';
    if((x.f[0] === 'phone' || x.f[0] === 'myphone') && !/^\+?[\d ()\-]{7,18}$/.test(x.v)) bad = x.v + ' does not look like a phone number.';
  });
  if(bad) return { text:bad + ' Tell me again and I will fill it in.' };
  var lines = found.map(function(x){ return 'Set ' + x.f[4] + ': ' + x.v; });
  return { text:'Save this on your profile?', lines:lines, confirm:function(){
    var cpatch = {}, spatch = {}, mpatch = {};
    found.forEach(function(x){ if(x.f[2] === 'me') mpatch[x.f[3]] = x.v; });
    found.forEach(function(x){
      if(x.f[2] === 'me') return;
      if(x.f[2] === 'company' || x.f[2] === 'both') cpatch[x.f[3]] = x.v;
      if(x.f[2] === 'settings') spatch[x.f[3]] = x.v;
      if(x.f[2] === 'both') spatch.shopName = x.v;
    });
    var meId = State.session && State.session.userId;
    if(Object.keys(mpatch).length && meId){ refs.users.doc(meId).update(mpatch); if(mpatch.name) State.session = Object.assign({}, State.session, { name:mpatch.name }); }
    if(Object.keys(cpatch).length) refs.company.set(Object.assign({}, State.company, cpatch));
    if(Object.keys(spatch).length){ State.settings = Object.assign({}, State.settings, spatch); try{ refs.settings.set(State.settings); }catch(e){ try{ saveSettings(); }catch(e2){} } }
    try{ logAudit('other', 'company', null, 'Pesa AI Assistant updated: ' + found.map(function(x){ return x.f[4]; }).join(', ')); }catch(e){}
    return 'Saved: ' + found.map(function(x){ return x.f[4]; }).join(', ') + '. Say show my company details to check.';
  } };
}
function docFetchSheet(title, head, rows, fname, kind){
  var plain = function(){ return title + '\n' + todayKey() + '\n\n' + [head].concat(rows).map(function(r){ return r.join('   '); }).join('\n'); };
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(title) + '</h2></div>' +
    '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + rows.length + ' ' + esc(tr('rows')) + '</div>' +
    '<div style="max-height:46vh;overflow:auto;border:1px solid var(--border);border-radius:10px;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr>' + head.map(function(h){ return '<th style="text-align:left;padding:6px 8px;position:sticky;top:0;background:var(--surface-2);">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.slice(0, 200).map(function(r){ return '<tr>' + r.map(function(c){ return '<td style="padding:5px 8px;border-top:1px solid var(--border);">' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
    (rows.length > 200 ? '<div style="font-size:12px;margin-top:4px;">' + esc(tr('Showing the first 200. Download has all of them.')) + '</div>' : '') +
    '<div id="dfChecks" class="banner" style="display:block;margin-top:8px;"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="dfCsv" type="button">' + tr('Download (CSV)') + '</button><button class="btn btn-ghost" id="dfPdf" type="button">' + tr('Download (PDF)') + '</button><button class="btn btn-ghost" id="dfPr" type="button">' + tr('Print') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost" id="dfX" type="button">' + tr('Close') + '</button></div>');
  async function make(){ var ok = await ensureJsPDF(); if(!ok){ toast(tr('Couldn’t load the PDF engine, check your connection and try again')); return null; } return docPdf(plain()); }
  ov.querySelector('#dfCsv').addEventListener('click', function(){ btSaveCsv(fname + '-' + todayKey() + '.csv', [head].concat(rows)); });
  ov.querySelector('#dfPdf').addEventListener('click', async function(){ var d = await make(); if(d){ var ok = await saveGeneratedPdf(d, fname + '-' + todayKey() + '.pdf'); if(ok) toast(tr('Downloaded')); } });
  ov.querySelector('#dfPr').addEventListener('click', async function(){ var d = await make(); if(d) printPdfDoc(d); });
  ov.querySelector('#dfX').addEventListener('click', closeModal);
  try{ var _pr = pcRows(kind, rows), _ck = ov.querySelector('#dfChecks'); if(!_pr.length){ _ck.style.display = 'none'; } else _ck.innerHTML = pcHtml(_pr, 'Checked by Blaze'); if(_pr.some(function(x){ return x.level === 'fail'; })) ov.querySelector('#dfCsv').textContent = tr('Download anyway (CSV)'); }catch(e){}
  return ov;
}
function docFetchRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(), m;
  if(!q || /^(how|where|what|why|when|who|can i|could|explain|is|are|do i|does)\b/.test(q)) return null;
  if(!/^(?:please\s+)?(?:get|fetch|bring|pull|find|show|give|export|download|print|list|prepare|make|generate)\b/.test(q)) return null;
  if(/\b(?:report|summary|invoice|statement|receipt|letter|reminder|vat|profit|analysis|chart|graph)\b/.test(q)) return null;
  var what = null, money = function(x){ return fmtMoney(Number(x) || 0); };
  var days = /\btoday\b/.test(q) ? 0 : /\byesterday\b/.test(q) ? 1 : /\b(?:this|last)\s+week\b|\b7 days\b/.test(q) ? 7 : /\b(?:this|last)\s+month\b|\b30 days\b/.test(q) ? 30 : null;
  if(/\b(?:low stock|running low|out of stock|reorder)\b/.test(q)) what = 'low';
  else if(/\b(?:debtors?|who owes|owing|owe us|accounts? owing|outstanding)\b/.test(q)) what = 'debtors';
  else if(/\b(?:customers?|customer list)\b/.test(q)) what = 'customers';
  else if(/\b(?:stock|inventory|products?)\b/.test(q) && !/\bsell\b/.test(q)) what = 'stock';
  else if(/\bsales?\b|\btakings\b|\btransactions\b/.test(q)) what = 'sales';
  else if(/\b(?:staff|team|employees?)\b/.test(q)) what = 'staff';
  if(!what) return null;
  if(what === 'low'){
    var lp = (State.products || []).filter(function(p){ var qn = Number(p.stockQty) || 0; return p.lowStock != null ? qn <= Number(p.lowStock) : qn <= (Number(State.settings.lowStockDefault) || 5); });
    if(!lp.length) return { text:'Nothing is low on stock right now.' };
    return { text:'Found ' + lp.length + ' low stock products.', confirmLabel:'Open list', confirm:function(){ docFetchSheet('Low stock', ['Product', 'In stock', 'Alert at', 'Cost', 'Price'], lp.map(function(p){ return [p.name, Number(p.stockQty) || 0, p.lowStock != null ? p.lowStock : State.settings.lowStockDefault, Number(p.costPrice) || 0, Number(p.sellPrice) || 0]; }), 'low-stock', 'low'); return 'Here is the list. Use Download or Print.'; } };
  }
  if(what === 'stock'){
    var sp = (State.products || []).slice().sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
    if(!sp.length) return { text:'There are no products yet.' };
    return { text:'Found ' + sp.length + ' products.', confirmLabel:'Open list', confirm:function(){ docFetchSheet('Stock list', ['Product', 'Barcode', 'In stock', 'Cost', 'Price'], sp.map(function(p){ return [p.name, p.barcode || '', Number(p.stockQty) || 0, Number(p.costPrice) || 0, Number(p.sellPrice) || 0]; }), 'stock-list', 'stock'); return 'Here is the list. Use Download or Print.'; } };
  }
  if(what === 'customers' || what === 'debtors'){
    var cs = (State.customers || []).filter(function(c){ return what === 'customers' || (Number(c.balance) || 0) > 0; }).sort(function(a, b){ return (Number(b.balance) || 0) - (Number(a.balance) || 0); });
    if(!cs.length) return { text: what === 'debtors' ? 'Nobody owes you anything right now.' : 'There are no customers yet.' };
    return { text:'Found ' + cs.length + (what === 'debtors' ? ' customers who owe you ' + money(cs.reduce(function(a, c){ return a + (Number(c.balance) || 0); }, 0)) + '.' : ' customers.'), confirmLabel:'Open list', confirm:function(){ docFetchSheet(what === 'debtors' ? 'Customers who owe' : 'Customers', ['Name', 'Phone', 'Email', 'Owes'], cs.map(function(c){ return [c.name, c.phone || '', c.email || '', Number(c.balance) || 0]; }), what === 'debtors' ? 'debtors' : 'customers', what); return 'Here is the list. Use Download or Print.'; } };
  }
  if(what === 'staff'){
    var us = (State.users || []).filter(function(u){ return u.active !== false; });
    return { text:'Found ' + us.length + ' team members.', confirmLabel:'Open list', confirm:function(){ docFetchSheet('Team', ['Name', 'Role'], us.map(function(u){ return [u.name, u.role || '']; }), 'team'); return 'Here is the list.'; } };
  }
  // sales in a period
  var start = new Date(); start.setHours(0, 0, 0, 0); var end = null, label = 'today';
  if(days === 1){ start.setDate(start.getDate() - 1); end = new Date(start.getTime() + 864e5); label = 'yesterday'; }
  else if(days === 7){ start.setDate(start.getDate() - 6); label = 'the last 7 days'; }
  else if(days === 30){ if(/\bthis month\b/.test(q)){ start.setDate(1); label = 'this month'; } else { start.setDate(start.getDate() - 29); label = 'the last 30 days'; } }
  else if(days === null){ label = 'today'; }
  var ss = (State.sales || []).filter(function(s){ var d = new Date(s.createdAt).getTime(); return d >= start.getTime() && (!end || d < end.getTime()); }).sort(function(a, b){ return new Date(a.createdAt) - new Date(b.createdAt); });
  if(!ss.length) return { text:'There are no sales for ' + label + '.' };
  var tot = ss.reduce(function(a, s){ return a + (Number(s.total) || 0); }, 0);
  return { text:'Found ' + ss.length + ' sales for ' + label + ', total ' + money(tot) + '.', confirmLabel:'Open list', confirm:function(){ docFetchSheet('Sales for ' + label, ['Date', 'Time', 'Items', 'Paid by', 'Total'], ss.map(function(s){ var d = new Date(s.createdAt); return [d.toISOString().slice(0, 10), d.toTimeString().slice(0, 5), saleUnits(s.items), s.paymentMethod || '', Number(s.total) || 0]; }), 'sales', 'sales'); return 'Here is the list. Use Download or Print.'; } };
}


/* ---- Blaze learns: facts, product nicknames, corrections and the questions it could not answer. This is memory, not new model weights. ---- */
var _dlLastQ = '';
function dlMem(){ var m = (State.settings && State.settings.blazeMem) || {}; return { facts:(m.facts || []).slice(), alias:Object.assign({}, m.alias || {}), unknown:(m.unknown || []).slice(), fixes:(m.fixes || []).slice(), todo:(m.todo || []).slice(), bdays:Object.assign({}, m.bdays || {}), macros:Object.assign({}, m.macros || {}), taught:(m.taught || []).slice() }; }
function dlSave(m){ m.facts = m.facts.slice(-60); m.unknown = m.unknown.slice(-100); m.fixes = m.fixes.slice(-60); m.todo = (m.todo || []).slice(-80); State.settings = Object.assign({}, State.settings, { blazeMem:m }); try{ refs.settings.set(State.settings); }catch(e){} }
function dlNorm(q){ return String(q || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
/** "when I say coke I mean Coca Cola 500ml": swap the nickname for the product name before Blaze reads the line */
function docApplyAlias(t){
  var m = (State.settings && State.settings.blazeMem && State.settings.blazeMem.alias) || null; if(!m) return t;
  Object.keys(m).forEach(function(k){ if(k) t = t.replace(new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi'), m[k]); });
  return t;
}
/** a question Blaze could not answer by itself is kept, so the owner can teach it or export it as training data */
function docLearnSeen(q, how){
  try{ var k = dlNorm(q); if(!k || k.length < 4) return; var m = dlMem(), e = m.unknown.find(function(x){ return x.k === k; });
    if(e){ e.n++; e.at = new Date().toISOString(); } else m.unknown.push({ k:k, q:String(q).slice(0, 160), n:1, at:new Date().toISOString(), how:how || '' });
    dlSave(m); }catch(e){}
}
function docLearnRequest(raw){
  var t = String(raw || '').trim().replace(/[.!]+$/, ''), q = t.toLowerCase(), m;
  if((m = t.match(/^(?:please\s+)?(?:remember|learn|note|keep in mind)(?:\s+that)?\s+(.{4,240})$/i))){
    var mem = dlMem(); if(mem.facts.some(function(f){ return dlNorm(f.t) === dlNorm(m[1]); })) return { text:'I already know that.' };
    mem.facts.push({ t:m[1].trim(), at:new Date().toISOString() }); dlSave(mem);
    return { text:'Learned: ' + m[1].trim() + '. I will keep it in mind when I answer.' };
  }
  if((m = t.match(/^when i say\s+(.{2,40}?),?\s+i mean\s+(.{2,80})$/i))){
    var key = m[1].trim().toLowerCase(), val = m[2].trim(), mem2 = dlMem(); mem2.alias[key] = val; dlSave(mem2);
    return { text:'Learned: when you say ' + key + ' I will read it as ' + val + '.' };
  }
  if((m = t.match(/^(?:that(?:'s| is)\s+wrong|wrong answer|that was wrong|no that(?:'s| is) wrong)[,:\s-]*(?:the\s+)?(?:right\s+|correct\s+)?(?:answer\s+)?(?:is\s+)?(.{4,240})$/i))){
    if(!_dlLastQ) return { text:'Ask me the question first, then tell me what the right answer is.' };
    var mem3 = dlMem(); mem3.fixes.push({ q:_dlLastQ, a:m[1].trim(), at:new Date().toISOString() }); mem3.facts.push({ t:'When asked "' + _dlLastQ + '" the right answer is: ' + m[1].trim(), at:new Date().toISOString() }); dlSave(mem3);
    return { text:'Thank you. I corrected myself and saved the right answer.' };
  }
  if(/^(?:what have you learned|what do you (?:know|remember)(?: about (?:my shop|me))?|show (?:what you have )?learned|what did i teach you)$/.test(q)){
    var mm = dlMem(), ls = mm.facts.slice(-8).map(function(f){ return '• ' + f.t; }).concat(Object.keys(mm.alias).slice(0, 6).map(function(k){ return '• ' + k + ' means ' + mm.alias[k]; }));
    if(mm.unknown.length) ls.push('I could not answer ' + mm.unknown.length + ' question(s) yet. Say: export what you learned');
    return { text: ls.length ? 'This is what I have learned:' : 'I have not learned anything yet. Tell me: remember that we close at 5 on Saturdays.', lines:ls };
  }
  if((m = t.match(/^(?:forget|unlearn)\s+(?:that\s+)?(.{3,120})$/i)) && !/\b(?:everything|all)\b/i.test(q)){
    var mf = dlMem(), w = dlNorm(m[1]), hit = mf.facts.filter(function(f){ return dlNorm(f.t).indexOf(w) > -1; }), ak = Object.keys(mf.alias).filter(function(k){ return k.indexOf(w) > -1; });
    if(!hit.length && !ak.length) return null;
    return { text:'Forget ' + (hit.length + ak.length) + ' thing(s) about "' + m[1] + '"?', lines:hit.map(function(f){ return f.t; }).concat(ak), confirm:function(){ var z = dlMem(); z.facts = z.facts.filter(function(f){ return dlNorm(f.t).indexOf(w) < 0; }); ak.forEach(function(k){ delete z.alias[k]; }); dlSave(z); return 'Forgotten.'; } };
  }
  if(/^(?:export|download|get)\s+(?:what you (?:have )?learned|your learning|the training data)$/.test(q)){
    var me = dlMem(), rows = me.fixes.map(function(f){ return ['correction', f.q, f.a]; }).concat(me.facts.map(function(f){ return ['fact', '', f.t]; })).concat(me.unknown.map(function(u){ return ['unanswered', u.q, 'asked ' + u.n + ' time(s)']; }));
    if(!rows.length) return { text:'I have nothing to export yet.' };
    return { text:'Found ' + rows.length + ' things I learned. This is a plain list you can also use to train a stronger Blaze later.', confirmLabel:'Open list', confirm:function(){ docFetchSheet('What Blaze learned', ['Kind', 'Question', 'Answer or note'], rows, 'blaze-learned', ''); return 'Here is the list.'; } };
  }
  return null;
}
/** the facts Blaze has been taught, handed to the model with a question so its answer follows the shop's own rules */
function docLearnPrefix(){
  var m = dlMem(); if(!m.facts.length) return '';
  return 'Facts about this shop, told by the owner: ' + m.facts.slice(-12).map(function(f){ return f.t; }).join('. ') + '. Question: ';
}
/* ---- Blaze suggests what is worth doing now ---- */
function docSuggestions(){
  var out = [], money = function(x){ return fmtMoney(Number(x) || 0); };
  try{
    var dueR = docRemindersDue(); if(dueR.length) out.push({ text:'Reminder: ' + dueR[0].t + (dueR.length > 1 ? ' and ' + (dueR.length - 1) + ' more' : ''), label:'My reminders', say:'my reminders' });
    var low = (State.products || []).filter(function(p){ var q = Number(p.stockQty) || 0; return p.lowStock != null ? q <= Number(p.lowStock) : q <= (Number(State.settings.lowStockDefault) || 5); });
    if(low.length) out.push({ text:low.length + ' product(s) are low on stock. I can list them for you.', label:'Low stock', say:'get the low stock list' });
    var owe = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; });
    if(owe.length) out.push({ text:owe.length + ' customer(s) owe you ' + money(owe.reduce(function(a, c){ return a + Number(c.balance); }, 0)) + '. I can list them or write reminders.', label:'Who owes us', say:'who owes us' });
    var under = (State.products || []).filter(function(p){ return Number(p.costPrice) > 0 && Number(p.sellPrice) > 0 && dpMargin(p, p.sellPrice, p.costPrice) < 0; });
    if(under.length) out.push({ text:under.length + ' product(s) sell below cost. Worth a look.', label:'Check stock list', say:'get my stock list' });
    var co = State.company || {}, miss = [['phone', 'phone'], ['email', 'email'], ['address', 'address'], ['vatNumber', 'VAT number']].filter(function(f){ return !co[f[0]]; }).map(function(f){ return f[1]; });
    if(miss.length) out.push({ text:tr('Your company profile has no {x} yet. Tell me and I will fill it in.').replace('{x}', miss.slice(0, 3).map(function(m){ return tr(m); }).join(', ')), label:'Fill my profile', say:'set my ' + ({ phone:'business phone', email:'business email', address:'business address' }[miss[0]] || miss[0]) });
    if(!(State.products || []).length) out.push({ text:'You have no products yet. I can add demo products so you can try Pesa.', label:'Demo stock', say:'add 100 demo products' });
    var td = todayKey(), sold = (State.sales || []).filter(function(s){ return String(s.createdAt || '').slice(0, 10) === td; });
    if(new Date().getHours() >= 16 && sold.length) out.push({ text:'It is late in the day. I can give you today’s sales to check and print.', label:'Today’s sales', say:'get sales for today' });
    var un = dlMem().unknown.length; if(un >= 5) out.push({ text:'I could not answer ' + un + ' questions. You can teach me or export them.', label:'What I learned', say:'what have you learned' });
  }catch(e){}
  var tips = [
    { text:'I can sell many products in one go, for example: sell 20 products.', label:'Try it', say:'sell 20 products' },
    { text:'Turn on Watch Blaze work and I will show every tap on the screen.', label:'Show me how', say:'how do I watch you work' },
    { text:'Teach me your shop’s own words: when I say coke I mean Coca Cola 500ml.', label:'Teach me', say:'when I say ', fill:true },
    { text:'Ask me for a briefing: good morning, or brief me.', label:'Brief me', say:'brief me' },
    { text:'Ask me what to do today and I will plan your day.', label:'Plan my day', say:'what should I do today' },
    { text:'Ask for a weekly summary, a margin check or your best customers.', label:'Weekly summary', say:'weekly summary' },
    { text:'I can write your supplier orders and your debtor reminders.', label:'Supplier orders', say:'order from my suppliers' },
    { text:'Count your stock out loud and I will compare it: counted 12 bread, 8 milk.', label:'Stock take', say:'stock take' },
    { text:'I can tell you what to order and what is not selling.', label:'What to order', say:'what should I order' },
    { text:'Ask me to compare this week with last week.', label:'Compare', say:'compare this week with last week' },
    { text:'I can make price tags, posters and a price list PDF.', label:'Price list', say:'make a price list' },
    { text:'I can read a Word file and draft a letter from it. Tap the paperclip.', label:'Paperclip', say:'how do I upload a document' },
    { text:'Ask me to write off expired stock: write off 2 bread as expired.', label:'Write off', say:'write off ', fill:true }
  ];
  var day = Math.floor(Date.now() / 864e5); out.push(tips[day % tips.length]); out.push(tips[(day + 3) % tips.length]);
  return out.map(function(x){ return x; });
}
function docSuggestRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').trim();
  if(!/^(?:suggest|any (?:ideas|suggestions)|what should i do|what can you (?:also )?do|what else can you do|help me with something|give me ideas|what do you suggest|what('s| is) next)(?:\s+blaze)?$/.test(q)) return null;
  var sg = docSuggestions();
  return { text:'Here is what I suggest:', lines:sg.slice(0, 5).map(function(x){ return '• ' + x.text; }), choices:sg.slice(0, 4).map(function(x){ return x.fill ? [x.label, x.say, true] : [x.label, x.say]; }) };
}

/* ---- Blaze grows: daily briefing, insights and comparisons, reorder and slow stock lists, and reminders that he brings up himself ---- */
function dgKey(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dgDay(n){ var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
/* a period named in words: [start, end) as dates, and a label */
function dgPeriod(q){
  var t0 = dgDay(0), mon = new Date(t0.getFullYear(), t0.getMonth(), 1);
  if(/\blast month\b/.test(q)) return { a:new Date(t0.getFullYear(), t0.getMonth() - 1, 1), b:mon, label:'last month' };
  if(/\bthis month\b/.test(q)) return { a:mon, b:dgDay(1), label:'this month' };
  if(/\blast week\b/.test(q)) return { a:dgDay(-13), b:dgDay(-6), label:'last week' };
  if(/\b(this week|week)\b/.test(q)) return { a:dgDay(-6), b:dgDay(1), label:'the last 7 days' };
  if(/\byesterday\b/.test(q)) return { a:dgDay(-1), b:dgDay(0), label:'yesterday' };
  if(/\btoday\b/.test(q)) return { a:dgDay(0), b:dgDay(1), label:'today' };
  return { a:dgDay(-29), b:dgDay(1), label:'the last 30 days' };
}
/* a voided sale never happened: the sale and the void that cancels it are both left out */
function dgSales(a, b){ var gone = {}; (State.sales || []).forEach(function(s){ if(s.type === 'void' && s.refundOf) gone[s.refundOf] = 1; }); return (State.sales || []).filter(function(s){ if(s.type === 'void' || gone[s.id]) return false; var d = new Date(s.createdAt).getTime(); return d >= a.getTime() && d < b.getTime(); }); }
function dgSum(list){ return list.reduce(function(x, s){ return x + (Number(s.total) || 0); }, 0); }
function dgTop(list){
  var by = {}; list.forEach(function(s){ if(s.type === 'refund') return; (s.items || []).forEach(function(i){ if(isPriceOff(i)) return; var k = i.productId || i.name; if(!k) return; var r = by[k] || (by[k] = { name:i.name || '', qty:0, rev:0 }); r.qty += Number(i.qty) || 0; r.rev += (i.lineTotal != null ? Number(i.lineTotal) : (Number(i.qty) || 0) * (Number(i.unitPrice) || 0)); }); });
  return Object.keys(by).map(function(k){ return by[k]; }).filter(function(r){ return r.qty > 0; }).sort(function(x, y){ return y.rev - x.rev; });
}
function dgMoney(x){ return fmtMoney(Math.round((Number(x) || 0) * 100) / 100); }
function dgPct(a, b){ if(!(b > 0)) return a > 0 ? 'up from nothing' : 'no change'; var p = Math.round((a - b) / b * 100); return p === 0 ? 'the same' : (p > 0 ? 'up ' + p + '%' : 'down ' + Math.abs(p) + '%'); }
var DR_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function docRepeatHits(x){ var wd = new Date().getDay(); return x.repeat === 'daily' || (x.repeat === 'weekdays' && wd >= 1 && wd <= 5) || String(x.repeat) === String(wd); }
function docRemindersDue(){ var t = todayKey(); return (dlMem().todo || []).filter(function(x){ if(x.done) return false; if(x.repeat !== undefined && x.repeat !== '') return docRepeatHits(x) && x.last !== t; return x.due && x.due <= t; }); }
function docRepeatLabel(x){ return x.repeat === 'daily' ? 'every day' : x.repeat === 'weekdays' ? 'every weekday' : 'every ' + DR_DAYS[+x.repeat]; }
function docBriefRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
  if(!/^(?:good (?:morning|afternoon|evening)|brief me|give me (?:a |my |the )?(?:brief|briefing|update|summary|rundown)|(?:daily|morning|evening) (?:brief|briefing)|how(?:'s| is) (?:the shop|business|my shop|my business|today|it going)|update me|what(?:'s| is) happening|catch me up|the rundown)(?:\s+blaze)?$/.test(q)) return null;
  var nm = ''; try{ nm = agName(); }catch(e){ nm = ''; }
  var hr = new Date().getHours(), hi = /^good (morning|afternoon|evening)/.test(q) ? q.match(/^good (\w+)/)[0] : (hr < 12 ? 'good morning' : hr < 17 ? 'good afternoon' : 'good evening');
  hi = hi.charAt(0).toUpperCase() + hi.slice(1) + (nm && nm !== 'there' ? ' ' + nm : '') + '.';
  var td = dgSales(dgDay(0), dgDay(1)), yd = dgSales(dgDay(-1), dgDay(0)), tt = dgSum(td), yt = dgSum(yd), lines = [];
  lines.push('Today so far: ' + td.length + ' sale(s), ' + dgMoney(tt) + '. Yesterday: ' + yd.length + ' sale(s), ' + dgMoney(yt) + '.');
  try{ var lo = btLowList().length, out = btOutList().length, ex = btExpiryList().length; if(lo || out || ex) lines.push('Stock: ' + ((out ? out + ' out, ' : '') + (lo ? lo + ' low, ' : '') + (ex ? ex + ' close to expiry' : '')).replace(/, $/, '') + '.'); }catch(e){}
  var owe = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; });
  if(owe.length) lines.push(owe.length + ' customer(s) owe you ' + dgMoney(owe.reduce(function(a, c){ return a + Number(c.balance); }, 0)) + '.');
  var due = docRemindersDue(); if(due.length) lines.push('Reminders: ' + due.slice(0, 3).map(function(x){ return x.t; }).join('; ') + '.');
  try{ var rk = agentRiskFindings().filter(function(f){ return f.level === 'high'; }); if(rk.length) lines.push(rk.length + ' risk warning(s) to look at: ' + rk[0].title + '.'); }catch(e){}
  var top = dgTop(yd.length ? yd : td)[0]; if(top) lines.push('Best seller ' + (yd.length ? 'yesterday' : 'today') + ': ' + top.name + '.');
  return { text:hi + ' ' + lines[0], lines:lines.slice(1), choices:[['Low stock', 'get the low stock list'], ['What to order', 'what should I order'], ['Who owes us', 'who owes us']] };
}
function docInsightRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(), m;
  if(/^(how|why|explain|can i|could)\b/.test(q) && !/^how (?:much|many)\b/.test(q)) return null;
  // compare two periods
  if((m = q.match(/^(?:please\s+)?(?:compare|how (?:does|do|is|are) )?\s*(this week|this month|today)(?:'s sales)?\s+(?:with|to|and|against|vs\.?|versus|compared (?:with|to))\s+(last week|last month|yesterday)$/)) || /^compare (?:my )?sales$|^(?:am i|are we) (?:doing )?(?:better|worse) than (?:last|yesterday)/.test(q)){
    var cur, prev, l1, l2, w = m ? m[1] : 'this week';
    if(/month/.test(w)){ cur = dgPeriod('this month'); prev = dgPeriod('last month'); l1 = 'This month'; l2 = 'last month'; }
    else if(/today/.test(w)){ cur = dgPeriod('today'); prev = dgPeriod('yesterday'); l1 = 'Today'; l2 = 'yesterday'; }
    else { cur = { a:dgDay(-6), b:dgDay(1) }; prev = { a:dgDay(-13), b:dgDay(-6) }; l1 = 'The last 7 days'; l2 = 'the 7 days before'; }
    var A = dgSales(cur.a, cur.b), B = dgSales(prev.a, prev.b), ta = dgSum(A), tb = dgSum(B), aa = A.length ? ta / A.length : 0, ab = B.length ? tb / B.length : 0;
    return { text:l1 + ' ' + dgMoney(ta) + ' from ' + A.length + ' sale(s), ' + dgPct(ta, tb) + ' on ' + l2 + ' (' + dgMoney(tb) + ' from ' + B.length + ').', lines:['Average sale: ' + dgMoney(aa) + ' now, ' + dgMoney(ab) + ' before.', A.length < B.length ? 'Fewer sales than before.' : A.length > B.length ? 'More sales than before.' : 'The same number of sales.'] };
  }
  // top sellers
  if((m = q.match(/^(?:what (?:are|is) )?(?:my |the |our )?(?:top|best)(?:\s*|-)(?:selling|sellers?|products?|items?)(?:\s+(?:this week|this month|today|yesterday|last week|last month))?$|^(?:what|which) (?:is|are) (?:my |the |our )?(?:best|top) sell(?:ing|ers?)(?:\s+.*)?$|^(?:what|which)(?: product)? sells (?:the )?(?:most|best)(?:\s+.*)?$/))){
    var pr = dgPeriod(q), tp = dgTop(dgSales(pr.a, pr.b)).slice(0, 5);
    if(!tp.length) return { text:'There are no sales for ' + pr.label + ' yet.' };
    return { text:'Top sellers for ' + pr.label + ': ' + tp[0].name + ' leads with ' + dgMoney(tp[0].rev) + '.', lines:tp.map(function(r, i){ return (i + 1) + '. ' + r.name + ': ' + r.qty + ' sold, ' + dgMoney(r.rev); }) };
  }
  // what to order
  if(/^(?:what|which)(?: products?| stock| items?)? (?:should|must|do) i (?:order|reorder|buy|restock)(?: (?:now|today|this week))?$|^(?:what to|reorder|restock)(?: order| list)?$|^(?:suggest(?:ed)?|make|get|give me) (?:a |my |the )?(?:reorder|order|restock)(?: list| suggestions?)?$/.test(q)){
    var rs = []; try{ rs = reorderSuggestions(); }catch(e){}
    if(!rs.length) return { text:'Nothing needs ordering right now. Every product has enough for a week or more.' };
    rs.sort(function(x, y){ return x.daysLeft - y.daysLeft; });
    return { text:rs.length + ' product(s) need ordering. ' + rs[0].product.name + ' is the most urgent.', lines:rs.slice(0, 4).map(function(r){ return r.product.name + ': ' + r.stock + ' left, order about ' + r.qty; }), confirmLabel:'Open order list', confirm:function(){
      docFetchSheet('Suggested reorder', ['Product', 'In stock', 'Sold per day', 'Days left', 'Order about'], rs.map(function(r){ return [r.product.name, r.stock, Math.round(r.perDay * 10) / 10, isFinite(r.daysLeft) ? Math.round(r.daysLeft) : 'no recent sales', r.qty]; }), 'reorder-list', ''); return 'Here is the list. Use Download or Print.'; } };
  }
  // slow movers
  if(/^(?:show |get |find |list )?(?:my )?(?:slow(?:[- ]moving)? (?:stock|products?|items?|movers)|dead stock|products? (?:that )?(?:are )?not selling|what(?:'s| is) not selling|stock (?:that )?(?:is )?not (?:moving|selling))$/.test(q)){
    var since = dgDay(-60).getTime(), sold = {}; (State.sales || []).forEach(function(s){ if(new Date(s.createdAt).getTime() >= since) (s.items || []).forEach(function(i){ if(i.productId) sold[i.productId] = 1; }); });
    var sl = (State.products || []).filter(function(p){ return (Number(p.stockQty) || 0) > 0 && !sold[p.id] && !p.demo; }).sort(function(x, y){ return (Number(y.stockQty) * (Number(y.costPrice) || 0)) - (Number(x.stockQty) * (Number(x.costPrice) || 0)); });
    if(!sl.length) return { text:'Every product with stock has sold in the last 60 days.' };
    var tie = sl.reduce(function(a, p){ return a + (Number(p.stockQty) || 0) * (Number(p.costPrice) || 0); }, 0);
    return { text:sl.length + ' product(s) have not sold in 60 days' + (tie > 0 ? ', about ' + dgMoney(tie) + ' of stock at cost' : '') + '.', lines:sl.slice(0, 4).map(function(p){ return p.name + ': ' + p.stockQty + ' in stock'; }), confirmLabel:'Open list', confirm:function(){ docFetchSheet('Slow moving stock', ['Product', 'In stock', 'Cost', 'Price'], sl.map(function(p){ return [p.name, Number(p.stockQty) || 0, Number(p.costPrice) || 0, Number(p.sellPrice) || 0]; }), 'slow-stock', ''); return 'Here is the list. Use Download or Print.'; } };
  }
  return null;
}
function docRemindDate(w){
  var d = dgDay(0), x;
  if(/\btomorrow\b/.test(w)) d = dgDay(1);
  else if(/\bnext week\b/.test(w)) d = dgDay(7);
  else if((x = w.match(/\bin (\d{1,2}) days?\b/))) d = dgDay(+x[1]);
  else if((x = w.match(/\b(\d{4}-\d{2}-\d{2})\b/))) return x[1];
  else if((x = w.match(/\b(?:on |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))){ var idx = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(x[1]), diff = (idx - d.getDay() + 7) % 7; d = dgDay(diff === 0 ? 7 : diff); }
  return dgKey(d);
}
function docRemindRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), q = t.toLowerCase(), m;
  if((m = t.match(/^(?:please\s+)?remind me every\s+(day|morning|evening|weekday|weekdays|sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?\s+(?:to |about |that )?(.{3,160})$/i)) || (m = t.match(/^(?:please\s+)?(?:every|each)\s+(day|morning|evening|weekday|weekdays|sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?\s*,?\s*remind me (?:to |about |that )?(.{3,160})$/i))){
    var wk = m[1].toLowerCase(), rep = /^(day|morning|evening)$/.test(wk) ? 'daily' : /^weekdays?$/.test(wk) ? 'weekdays' : String(DR_DAYS.indexOf(wk)), what2 = m[2].trim();
    var mem2 = dlMem(); mem2.todo.push({ t:what2, due:todayKey(), repeat:rep, last:'', done:false, at:new Date().toISOString() }); dlSave(mem2);
    return { text:'I will remind you to ' + what2 + ' ' + docRepeatLabel({ repeat:rep }) + '. Say: done with ' + what2.split(' ').slice(0, 3).join(' ') + ' to tick it off for today, or clear reminders to remove it.' };
  }
  if((m = t.match(/^(?:please\s+)?remind me (?:to |about |that )?(.{3,160})$/i))){
    var body = m[1], when = /\b(today|tomorrow|next week|in \d{1,2} days?|\d{4}-\d{2}-\d{2}|(?:on |next )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/i.exec(body);
    var due = docRemindDate(body.toLowerCase()), what = body.replace(/\s*\b(?:today|tomorrow|next week|in \d{1,2} days?|\d{4}-\d{2}-\d{2}|(?:on |next )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b\s*/ig, ' ').replace(/\s+/g, ' ').trim();
    if(!what) return { text:'What should I remind you about?' };
    var mem = dlMem(); mem.todo.push({ t:what, due:due, done:false, at:new Date().toISOString() }); dlSave(mem);
    return { text:'I will remind you to ' + what + (when ? ' on ' + due + '.' : ' today.') + ' I will bring it up when I speak to you, and in the briefing.' };
  }
  if(/^(?:what(?:'s| is| are) )?(?:my |the )?(?:reminders?|to ?do(?: list)?|tasks?)(?: (?:list|for today))?$|^show (?:my )?(?:reminders?|to ?do(?: list)?)$/.test(q)){
    var ls = dlMem().todo.filter(function(x){ return !x.done; }).sort(function(a, b){ return String(a.due || '').localeCompare(String(b.due || '')); });
    return { text:ls.length ? 'You have ' + ls.length + ' reminder(s).' : 'You have no reminders. Say: remind me to order bread tomorrow.', lines:ls.slice(0, 8).map(function(x){ return (x.repeat !== undefined && x.repeat !== '' ? docRepeatLabel(x) : x.due) + ': ' + x.t; }) };
  }
  if((m = t.match(/^(?:done with|finished|completed|tick off|clear|remove|delete)\s+(?:the\s+)?(?:reminder\s+)?(?:about\s+|to\s+)?(.{3,100})$/i)) && !/^(?:the |my )?(?:cart|sale|reminders?|all)\b/i.test(m[1])){
    var key = dlNorm(m[1]), mm = dlMem(), hit = mm.todo.filter(function(x){ return !x.done && dlNorm(x.t).indexOf(key) > -1; });
    if(!hit.length) return null;
    return { text:'Mark ' + hit.length + ' reminder(s) as done: ' + hit.map(function(x){ return x.t; }).join('; ') + '?', confirm:function(){ var z = dlMem(); z.todo.forEach(function(x){ if(!x.done && dlNorm(x.t).indexOf(key) > -1) if(x.repeat !== undefined && x.repeat !== '') x.last = todayKey(); else x.done = true; }); dlSave(z); return 'Marked as done.'; } };
  }
  if(/^(?:clear|remove|delete) (?:all )?(?:my )?reminders$/.test(q)){
    var cnt = dlMem().todo.filter(function(x){ return !x.done; }).length; if(!cnt) return { text:'You have no reminders.' };
    return { text:'Clear all ' + cnt + ' reminders?', confirm:function(){ var z = dlMem(); z.todo = []; dlSave(z); return 'Cleared.'; } };
  }
  return null;
}

/* ---- Blaze writes: messages, posts, emails, thank you notes, product descriptions, speeches and more, on any subject ---- */
var DW_KINDS = { message:'message', whatsapp:'WhatsApp message', text:'text message', sms:'text message', email:'email', post:'social media post', 'facebook post':'Facebook post', caption:'social media caption', 'thank you':'thank you note', 'thank you note':'thank you note', apology:'apology', speech:'short speech', description:'product description', 'product description':'product description', slogan:'slogan', tagline:'tagline', offer:'special offer message', promotion:'promotion message', reply:'reply', response:'reply', 'job advert':'job advert', 'job ad':'job advert', invitation:'invitation', story:'short story', poem:'poem', paragraph:'paragraph', summary:'summary', report:'short report', review:'review reply', complaint:'complaint reply', welcome:'welcome message', greeting:'greeting' };
function docWriteTemplate(kind, topic, to){
  var me = senderIdentity().name, t = topic.replace(/\.$/, ''), cap = t.charAt(0).toUpperCase() + t.slice(1), hi = to ? 'Hi ' + to + ',' : 'Hello,';
  if(/email|message|reply|offer|promotion|welcome|greeting|invitation|thank you|apology/.test(kind)) return [hi, '', cap + '.', '', 'Thank you,', me].join('\n');
  if(/post|caption/.test(kind)) return cap + '.\n\nFrom ' + me + '.';
  return cap + '.';
}
function docWriteRequest(raw){
  var t = String(raw || '').trim().replace(/[?!]+$/, ''), m, re = function(x){ return new RegExp(x, 'i'); };
  if(/\b(advert|ad|poster|flyer|marketing|letter|notice|memo|policy|invoice|receipt|report on|statement|reminder)\b/i.test(t) && !/^(?:please\s+)?write\s+(?:me\s+)?(?:a|an|the)\s+(?:post|caption|message)\b/i.test(t)) return null;
  m = t.match(re('^(?:please\\s+|can you\\s+|could you\\s+|i want you to\\s+|blaze\\s+)?(?:write|draft|compose|create|prepare|type)\\s+(?:me\\s+|for me\\s+)?(?:a|an|the|my|some)?\\s*([a-z ]{3,24}?)(?:\\s+(?:to|for)\\s+([^,]{2,50}?))?\\s+(?:about|regarding|on|saying(?:\\s+that)?|that says|to say|telling(?:\\s+\\w+)?)\\s+(.{3,400})$'));
  if(!m){ var m2 = t.match(re('^(?:please\\s+|can you\\s+|could you\\s+|blaze\\s+)?(?:write|draft|compose|create|prepare)\\s+(?:me\\s+)?(?:a|an|the|my|some)\\s+(product description|description|slogan|tagline|caption|post)\\s+(?:for|of)\\s+(.{3,400})$')); if(m2) m = [m2[0], m2[1], '', m2[2]]; }
  if(!m) return null;
  var kw = m[1].toLowerCase().trim().replace(/\s+$/, ''), kind = DW_KINDS[kw];
  if(!kind){ kind = DW_KINDS[kw.replace(/s$/, '')]; }
  if(!kind){ var ks = Object.keys(DW_KINDS).sort(function(a, b){ return b.length - a.length; }).filter(function(k){ return new RegExp('\\b' + k + 's?\\b').test(kw); }); if(ks.length) kind = DW_KINDS[ks[0]]; }
  if(!kind) return null;
  var to = (m[2] || '').trim(), topic = m[3].trim(), title = kind.charAt(0).toUpperCase() + kind.slice(1);
  if(to && /^(me|us|you)$/i.test(to)) to = '';
  var ask = 'Write a ' + kind + (to ? ' for ' + to : '') + ' from ' + senderIdentity().name + ' about: ' + topic.slice(0, 500) + '. Warm, clear, short. Give only the ' + kind + '. Do not use dashes. Do not invent prices, amounts, dates or promises. Do not claim approval, accreditation or that anything is fully secure.';
  return { text:'Open a ' + kind + (to ? ' for ' + to : '') + ' about ' + topic + '?', confirmLabel:'Write it', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ openLetterSheet(title, docWriteTemplate(kind, topic, to), ask, '', true); }, 250); }, 300);
    return 'Opening the ' + kind + (aiReady() ? ' and writing it.' : '. Turn on Blaze for him to write it in full.');
  } };
}

/* ---- Blaze fills in forms: "fill in name Maria, phone 0811234567" or "put 25 in the price". It types into the open form like a person would and never saves or sends by itself.
 * Passwords, PINs, codes, card numbers and secrets are never filled: the owner types those in. ---- */
var DF_BLOCK = /pass(?:word|code|phrase)?|\bpin\b|\bpins\b|\botp\b|one.?time|verification code|\bcvv\b|\bcvc\b|card number|card no|secret|token|api.?key|security (?:code|answer)|2fa|\bmfa\b/i;
function dfNorm(x){ return String(x || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function dfFields(){
  var skip = null; try{ var q = document.getElementById('agQ'); if(q){ skip = q; while(skip.parentNode && skip.parentNode !== document.body && !(skip.classList && /sheet|modal|overlay/i.test(skip.className + ' ' + skip.id))) skip = skip.parentNode; } }catch(e){}
  var all = Array.prototype.slice.call(document.querySelectorAll('input,textarea,select'));
  return all.filter(function(el){
    if(skip && skip.contains(el)) return false;
    if(el.id === 'agQ' || el.closest && el.closest('#planBub')) return false;
    var ty = (el.type || '').toLowerCase(); if(/^(hidden|file|button|submit|reset|image|range|color|checkbox|radio)$/.test(ty)) return false;
    if(el.disabled || el.readOnly) return false;
    var r = el.getBoundingClientRect(); return !!(el.offsetParent || (r.width && r.height));
  });
}
function dfLabel(el){
  var bits = [];
  try{ if(el.id){ var l = document.querySelector('label[for="' + String(el.id).replace(/"/g, '') + '"]'); if(l) bits.push(l.textContent); } }catch(e){}
  try{ var pl = el.closest('label'); if(pl) bits.push(pl.textContent); var f = el.closest('.field, .ae-row'); if(f){ var fl = f.querySelector('label'); if(fl) bits.push(fl.textContent); } }catch(e){}
  bits.push(el.getAttribute('placeholder') || '', el.getAttribute('aria-label') || '', el.name || '', String(el.id || '').replace(/([a-z])([A-Z])/g, '$1 $2'));
  return bits.join(' ');
}
function dfBlocked(el){ var ty = (el.type || '').toLowerCase(), ac = el.getAttribute('autocomplete') || ''; return ty === 'password' || /password|one-time-code|cc-/.test(ac) || DF_BLOCK.test(dfLabel(el)); }
function dfSet(el, val){
  var tag = el.tagName.toLowerCase();
  if(tag === 'select'){ var nv = dfNorm(val), op = Array.prototype.filter.call(el.options, function(o){ return dfNorm(o.text) === nv || dfNorm(o.value) === nv; })[0] || Array.prototype.filter.call(el.options, function(o){ return nv && (dfNorm(o.text).indexOf(nv) > -1 || nv.indexOf(dfNorm(o.text)) > -1) && dfNorm(o.text); })[0]; if(!op) return false; el.value = op.value; }
  else { var proto = tag === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, d = Object.getOwnPropertyDescriptor(proto, 'value'); if(d && d.set) d.set.call(el, val); else el.value = val; }
  el.dispatchEvent(new Event('input', { bubbles:true })); el.dispatchEvent(new Event('change', { bubbles:true })); return true;
}
function dfFind(key, fields){
  var k = dfNorm(key).replace(/^(?:the|my|a|an)\s+/, '').replace(/\s+(?:field|box|here|please)$/, ''); if(!k) return null;
  var best = null, bs = 0;
  fields.forEach(function(el){ var lab = dfNorm(dfLabel(el)); if(!lab) return; var sc = 0;
    if(lab === k) sc = 100; else if(new RegExp('(^| )' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)').test(lab)) sc = 70 + Math.min(20, k.length); else { var w = k.split(' ').filter(function(x){ return x.length > 2; }); if(w.length && w.every(function(x){ return lab.indexOf(x) > -1; })) sc = 40 + w.length; }
    if(sc > bs){ bs = sc; best = el; } });
  return best;
}
function docFillRequest(raw){
  var t = String(raw || '').trim().replace(/[?!]+$/, ''), m, fields0 = dfFields();
  m = t.match(/^(?:please\s+)?(?:blaze\s+)?(?:fill(?:\s+in)?|type|enter|put|write|key in|input)\s+(.{2,500})$/i); if(!m) return null;
  var body = m[1], pairs = [], x;
  // "<value> in the <field>"  /  "<value> into <field>"
  if((x = body.match(/^(.+?)\s+(?:in|into|on)\s+(?:the\s+|my\s+)?([a-z][a-z .]{1,40}?)(?:\s+(?:field|box))?$/i)) && !/[:=]|\bwith\b|\bas\b/i.test(body)) pairs.push([x[2], x[1]]);
  else {
    // "<field> with|as|to|: <value>" possibly several: "name Maria, phone 0811234567"
    var parts = body.split(/\s*(?:,|;|\band\b(?=\s+(?:the\s+)?[a-z ]{2,24}\s+(?:with|as|to|is|:|=)))\s*/i).filter(Boolean);
    var parts2 = []; parts.forEach(function(seg){ var bits = seg.split(/\s+and\s+/i), cur = bits[0]; for(var bi = 1; bi < bits.length; bi++){ var nw = bits[bi].split(/\s+/).slice(0, 2); if(dfFind(nw[0], fields0) || dfFind(nw.join(' '), fields0)){ parts2.push(cur); cur = bits[bi]; } else cur += ' and ' + bits[bi]; } parts2.push(cur); }); parts = parts2;
    parts.forEach(function(seg){ seg = seg.replace(/^(?:the\s+|my\s+)/i, ''); var y = seg.match(/^([a-z][a-z .]{1,30}?)\s*(?:with|as|to|is|[:=])\s*(.+)$/i), w = seg.split(/\s+/);
      if(!y && w.length > 1){ if(dfFind(w[0], fields0)) y = [seg, w[0], w.slice(1).join(' ')]; else if(w.length > 2 && dfFind(w[0] + ' ' + w[1], fields0)) y = [seg, w[0] + ' ' + w[1], w.slice(2).join(' ')]; else if(w.length > 1) y = [seg, w[0], w.slice(1).join(' ')]; }
      if(y) pairs.push([y[1], y[2]]); });
  }
  if(!pairs.length) return null;
  var fields = dfFields(); if(!fields.length) return null;
  var done = [], missed = [], refused = [], allFields = fields;
  // a blocked field is refused even if it was named only loosely
  pairs.forEach(function(pr){ var key = pr[0], val = String(pr[1]).trim().replace(/^["'“”]|["'“”]$/g, '');
    if(DF_BLOCK.test(key)){ refused.push(key); return; }
    var el = dfFind(key, allFields); if(!el){ missed.push(key); return; }
    if(dfBlocked(el)){ refused.push(key); return; }
    if(dfSet(el, val)) done.push(dfNorm(key) + ': ' + val); else missed.push(key); });
  if(!done.length && !refused.length && !(missed.length && /^(?:please\s+)?(?:blaze\s+)?fill\b/i.test(t))) return null;
  var out = [];
  if(done.length) out.push('Filled in ' + done.join(', ') + '. Check it, then tap Save yourself.');
  if(refused.length) out.push('I never fill in passwords, PINs or codes. Please type ' + refused.join(' and ') + ' yourself.');
  if(missed.length) out.push('I could not find a field for ' + missed.join(' or ') + ' on this screen.');
  return { text:out.join(' ') };
}

/* ---- Blaze helps with suppliers, debtors and stock counts. Nothing is sent by Blaze: each message opens in WhatsApp or email for the owner to read and send. ---- */
function dsSheet(title, intro, cards, foot){
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(title) + '</h2></div><div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + esc(intro) + '</div>' +
    cards.map(function(c, i){ return '<div class="card" style="padding:10px;margin-bottom:10px;"><div style="font-weight:700;">' + esc(c.head) + '</div>' + (c.sub ? '<div style="font-size:12px;color:var(--text-muted);margin:2px 0 6px;">' + esc(c.sub) + '</div>' : '') +
      '<textarea id="dsT' + i + '" rows="' + (c.rows || 6) + '" style="width:100%;">' + esc(c.text) + '</textarea>' +
      '<div class="actions"><button class="btn btn-primary" type="button" data-dswa="' + i + '"' + (c.phone ? '' : ' disabled') + '>' + esc(tr(c.phone ? 'Open in WhatsApp' : 'No phone number')) + '</button>' + (c.email !== undefined ? '<button class="btn btn-ghost" type="button" data-dsem="' + i + '"' + (c.email ? '' : ' disabled') + '>' + esc(tr(c.email ? 'Email' : 'No email')) + '</button>' : '') + '<button class="btn btn-ghost" type="button" data-dscp="' + i + '">' + esc(tr('Copy')) + '</button></div></div>'; }).join('') +
    '<div class="actions">' + (foot ? '<button class="btn btn-ghost" id="dsMore" type="button">' + esc(tr(foot.label)) + '</button>' : '') + '<button class="btn btn-ghost" id="dsX" type="button">' + tr('Close') + '</button></div>');
  var tx = function(i){ return ov.querySelector('#dsT' + i).value; };
  ov.querySelectorAll('[data-dswa]').forEach(function(b){ b.addEventListener('click', function(){ var c = cards[+b.getAttribute('data-dswa')]; try{ window.open(buildWhatsAppUrl(c.phone, tx(+b.getAttribute('data-dswa'))), '_blank', 'noopener'); logAudit('message_shared', c.kind || 'message', c.id || '', c.head + ' by WhatsApp'); }catch(e){} b.textContent = tr('Opened. Tap send in WhatsApp.'); }); });
  ov.querySelectorAll('[data-dsem]').forEach(function(b){ b.addEventListener('click', function(){ var i = +b.getAttribute('data-dsem'), c = cards[i]; try{ window.location.href = buildMailtoUrl(c.email, c.subject || title, tx(i)); logAudit('message_shared', c.kind || 'message', c.id || '', c.head + ' by email'); }catch(e){} }); });
  ov.querySelectorAll('[data-dscp]').forEach(function(b){ b.addEventListener('click', function(){ var i = +b.getAttribute('data-dscp'), box = ov.querySelector('#dsT' + i); try{ navigator.clipboard.writeText(box.value).then(function(){ toast(tr('Copied')); }, function(){ box.select(); document.execCommand('copy'); toast(tr('Copied')); }); }catch(e){ box.select(); try{ document.execCommand('copy'); toast(tr('Copied')); }catch(x){} } }); });
  ov.querySelector('#dsX').addEventListener('click', closeModal);
  var mo = ov.querySelector('#dsMore'); if(mo && foot) mo.addEventListener('click', function(){ closeModal(); setTimeout(foot.run, 250); });
  return ov;
}
function docSupplierOrderRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
  if(!/^(?:please\s+)?(?:(?:order|reorder|restock)(?: stock)? (?:from )?(?:all )?(?:my |the |our )?suppliers?|(?:message|whatsapp|send|draft|write|prepare|make)(?: me)?(?: the| my| all)? (?:supplier orders?|orders? (?:to|for) (?:my |the |our )?suppliers?|(?:my |the |our )?suppliers?(?: orders?)?)|supplier orders?)$/.test(q)) return null;
  var groups = []; try{ groups = btOrderGroups(); }catch(e){}
  if(!groups.length) return { text:'Nothing needs ordering right now, so there is nothing to send to suppliers.' };
  var cards = [], nosup = 0;
  groups.forEach(function(g){
    var sup = g.supplierId ? (State.suppliers || []).filter(function(x){ return x.id === g.supplierId; })[0] : null;
    if(!sup){ nosup += g.rows.length; return; }
    var items = g.rows.map(function(r){ return { name:r.product.name, qty:r.qty }; });
    cards.push({ head:sup.name, sub:items.length + ' product(s)' + (sup.phone ? '' : '. No phone number on file.'), text:btOrderText(sup, items), phone:sup.phone || '', email:sup.email || '', subject:'Order from ' + btShop(), kind:'supplier', id:sup.id, rows:8 });
  });
  if(!cards.length) return { text:nosup + ' product(s) need ordering, but none has a supplier set. Open the order screen to choose suppliers first.', confirmLabel:'Open order screen', confirm:function(){ setTimeout(function(){ closeModal(); setTimeout(function(){ openStockxSheet('order'); }, 250); }, 300); return 'Opening the order screen.'; } };
  return { text:cards.length + ' supplier message(s) are ready' + (nosup ? ', and ' + nosup + ' product(s) have no supplier yet' : '') + '. You read each one and send it yourself.', confirmLabel:'Open the messages', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Supplier orders', 'Check the quantities, change anything you like, then open it in WhatsApp or email. Nothing is sent until you tap send there.', cards, { label:'Open the full order screen', run:function(){ openStockxSheet('order'); } }); }, 250); }, 300);
    return 'Opening the supplier messages.'; } };
}
function docDebtorChaseRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
  if(!/^(?:please\s+)?(?:(?:chase|follow up|follow-up|remind|message|whatsapp|nudge)(?: up)?(?: all| all my| my| the| our)? (?:debtors|customers who owe(?: us| me)?(?: money)?|everyone who owes(?: us| me)?|people who owe(?: us| me)?|overdue customers)|(?:write|draft|prepare|make|send)(?: me)?(?: the| my| all)? (?:debtor|payment) reminders?|payment reminders?(?: for all)?|debtor follow[- ]?ups?)$/.test(q)) return null;
  var owe = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }).sort(function(a, b){ return Number(b.balance) - Number(a.balance); });
  if(!owe.length) return { text:'Nobody owes you money right now.' };
  var shop = btShop(), cards = owe.slice(0, 30).map(function(c){
    var nm = String(c.name || 'there').split(/\s+/)[0];
    return { head:c.name + ': ' + dgMoney(c.balance), sub:c.phone ? c.phone : 'No phone number on file', text:'Hello ' + nm + ', this is ' + shop + '. A friendly reminder that your account balance is ' + dgMoney(c.balance) + '. Please settle it when you can. If you have already paid, thank you and please ignore this message.', phone:c.phone || '', kind:'customer', id:c.id, rows:4 }; });
  return { text:owe.length + ' customer(s) owe you ' + dgMoney(owe.reduce(function(a, c){ return a + Number(c.balance); }, 0)) + '. Reminders are ready for ' + cards.length + '. You send each one yourself.', confirmLabel:'Open the reminders', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Payment reminders', 'Polite reminders, largest balance first. Read each one, then open it in WhatsApp and tap send there. Nothing is sent for you.', cards, null); }, 250); }, 300);
    return 'Opening the reminders.'; } };
}
function docStockTakeRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m;
  if(/^(?:please\s+)?(?:start |do |begin )?(?:a |the |my )?(?:stock ?take|stock count|count(?:ing)? (?:the )?stock)$/i.test(t)) return { text:'Tell me what you counted, for example: counted 12 bread, 8 milk, 30 sugar. I will show the differences from your system stock and change them only after you confirm.' };
  if(!(m = t.match(/^(?:please\s+)?(?:i\s+|we\s+)?(?:counted|count|stock ?take|stock count)\s*(?:is|are|:|-)?\s+(.{3,600})$/i))) return null;
  var cashier = false; try{ cashier = isCashier(); }catch(e){} if(cashier) return { text:'Only a manager or the owner can change stock counts.' };
  var rows = [], bad = [];
  m[1].split(/\s*(?:,|;|\band\b|\+)\s*/i).filter(Boolean).forEach(function(part){
    var a = part.match(/^(\d+)\s*(?:x\s+|units? of |of )?(.+)$/i), b = part.match(/^(.+?)\s*(?:is|are|has|have|=|:|-)?\s*(\d+)$/i), name, n;
    if(a){ n = +a[1]; name = a[2]; } else if(b){ n = +b[2]; name = b[1]; } else { bad.push(part); return; }
    var f = docFindProducts(name.trim()); if(f.length === 1) rows.push({ p:f[0], n:n }); else bad.push(name.trim() + (f.length > 1 ? ' (which one?)' : ' (not in stock list)'));
  });
  if(!rows.length) return { text:'I could not match any product. ' + (bad.length ? 'Problems: ' + bad.join(', ') + '.' : '') };
  var lines = rows.map(function(r){ var cur = Number(r.p.stockQty) || 0, d = r.n - cur; return r.p.name + ': counted ' + r.n + ', system ' + cur + (d === 0 ? ', matches' : d > 0 ? ', ' + d + ' more' : ', ' + Math.abs(d) + ' fewer'); });
  var changed = rows.filter(function(r){ return r.n !== (Number(r.p.stockQty) || 0); });
  if(!changed.length) return { text:'Every count matches your system stock. Nothing to change.', lines:lines };
  return { text:'Update stock to your count for ' + changed.length + ' product(s)?' + (bad.length ? ' Not matched: ' + bad.join(', ') + '.' : ''), lines:lines, confirmLabel:'Update stock', confirm:function(){
    changed.forEach(function(r){ var old = Number(r.p.stockQty) || 0; refs.products.doc(r.p.id).update({ stockQty:r.n }); try{ logAudit('update', 'stocktake', r.p.id, r.p.name + ' counted ' + r.n + ' (was ' + old + ') by ' + (State.session ? State.session.name : '')); }catch(e){} });
    try{ checkLowStockAlerts(changed.map(function(r){ return { product:r.p, newQty:r.n }; })); }catch(e){}
    return 'Stock updated for ' + changed.length + ' product(s).'; } };
}

/* ---- Blaze, more: weekly summary, expenses by voice, best and lapsed customers, margin check, cashier watch, change log, messages to customers ---- */
function dmQ(raw){ return String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(); }
function dmCustSales(days){
  var since = dgDay(-days).getTime(), by = {};
  (State.sales || []).forEach(function(s){ if(s.type === 'void' || s.refundOf || !s.customerId) return; var t = new Date(s.createdAt).getTime(), r = by[s.customerId] || (by[s.customerId] = { id:s.customerId, name:s.customerName || '', total:0, n:0, last:0 });
    if(t >= since){ r.total += Number(s.total) || 0; r.n++; } if(t > r.last) r.last = t; if(!r.name) r.name = s.customerName || ''; });
  return by;
}
function docSummaryRequest(raw){
  var q = dmQ(raw), m = q.match(/^(?:please\s+)?(?:give me |show me |send me |make |write |prepare )?(?:a |my |the )?(weekly|monthly|week|month|owner)(?:ly)? (?:summary|report|review|update|rundown)$|^(?:summary|summarise|summarize|review) (?:of )?(?:the |my |this )?(week|month)$/);
  if(!m) return null;
  var mon = /month/.test(q), cur = mon ? dgPeriod('this month') : { a:dgDay(-6), b:dgDay(1), label:'the last 7 days' }, prev = mon ? dgPeriod('last month') : { a:dgDay(-13), b:dgDay(-6) };
  var A = dgSales(cur.a, cur.b), B = dgSales(prev.a, prev.b), ta = dgSum(A), tb = dgSum(B);
  var F = dpFinSummary(todayKey(cur.a), todayKey(new Date(cur.b.getTime() - 43200000)));   // the same rules as Profit and Loss
  var tp = dgTop(A).slice(0, 3), lines = ['Sales: ' + dgMoney(ta) + ' from ' + A.length + ' sale(s), ' + dgPct(ta, tb) + ' on the period before (' + dgMoney(tb) + ').', 'Gross profit' + (F.vat ? ' without VAT' : '') + ': ' + dgMoney(F.gross) + '. Running costs: ' + dgMoney(F.expenses) + '. Left after running costs: ' + dgMoney(F.net) + '.'];
  if(tp.length) lines.push('Top sellers: ' + tp.map(function(r){ return r.name; }).join(', ') + '.');
  var owe = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }); if(owe.length) lines.push(owe.length + ' customer(s) owe ' + dgMoney(owe.reduce(function(x, c){ return x + Number(c.balance); }, 0)) + '.');
  try{ var lo = btLowList().length, ou = btOutList().length; if(lo || ou) lines.push('Stock: ' + ou + ' out, ' + lo + ' low.'); }catch(e){}
  var rf = A.filter(function(s){ return s.refundOf; }).length; if(rf) lines.push(rf + ' refund or void record(s) in this period.');
  lines.push('Figures come from the records on this device. Profit is worked out the same way as in Profit and Loss, before income tax, and this is not an accounting statement.');
  return { text:(mon ? 'This month' : 'Your week') + ' in short: ' + dgMoney(ta) + ' in sales.', lines:lines, confirmLabel:'Open to download or print', confirm:function(){ docFetchSheet(mon ? 'Monthly summary' : 'Weekly summary', ['Item', 'Figure'], lines.map(function(l, i){ return ['Line ' + (i + 1), l]; }), 'summary', ''); return 'Here it is. Use Download or Print.'; } };
}
function docExpenseRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:record|add|log|capture|enter|book)\s+(?:an?\s+)?expense\s+(?:of\s+)?(?:n\$?|nad\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:n\$|nad|dollars?)?\s*(?:for|on|to)\s+(.{2,80}?)(?:\s+(?:paid |from |by |using )?(?:from |with |by )?(cash|bank|card)(?: drawer)?)?$/i) || t.match(/^(?:please\s+)?(?:i\s+)?(?:paid|spent)\s+(?:n\$?|nad\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:n\$|nad|dollars?)?\s+(?:for|on)\s+(.{2,80}?)(?:\s+(?:from |with |by |using )?(cash|bank|card))?$/i);
  if(!m) return null;
  var amt = parseFloat(String(m[1]).replace(',', '.')), what = m[2].trim().replace(/^(the|my)\s+/i, ''), via = (m[3] || '').toLowerCase(), paid = via === 'bank' ? 'Bank' : via === 'card' ? 'Card' : 'Cash drawer';
  if(!(amt > 0)) return null;
  var cats = (typeof EXPENSE_CATEGORIES !== 'undefined' ? EXPENSE_CATEGORIES : ['Other']), lw = what.toLowerCase(), cat = (/electric|power|nampower/.test(lw) ? 'Electricity' : /water/.test(lw) ? 'Water' : /rent/.test(lw) ? 'Rent' : /transport|fuel|petrol|diesel|taxi|delivery/.test(lw) ? 'Transport' : /wage|salary|salaries/.test(lw) ? 'Wages' : /airtime|data|internet|wifi/.test(lw) ? 'Airtime/Data' : /repair|maintenance|fix|service/.test(lw) ? 'Maintenance' : /stock|supplier|goods|bread|milk/.test(lw) ? 'Stock purchase' : 'Other'); if(cats.indexOf(cat) < 0) cat = cats[cats.length - 1];
  var cashier = false; try{ cashier = isCashier(); }catch(e){} if(cashier) return { text:'Only a manager or the owner can record expenses.' };
  return { text:'Record an expense of ' + dgMoney(amt) + ' for ' + what + ' (' + cat + ', paid from ' + paid.toLowerCase() + ')?', confirmLabel:'Record it', confirm:function(){
    refs.expenses.doc().set({ category:cat, amount:amt, note:what, paidFrom:paid, ref:'', createdAt:new Date().toISOString() }).then(function(ref){ try{ logAudit('create', 'expense', ref && ref.id, 'Expense ' + dgMoney(amt) + ' (' + cat + ') by voice or chat'); }catch(e){} });
    return 'Expense recorded.'; } };
}
function docCustomerInsightRequest(raw){
  var q = dmQ(raw);
  if(/^(?:who are |show |list |find )?(?:my |our |the )?(?:best|top|loyal|biggest|most loyal)(?: \w+)? customers$|^(?:who|which customers?) (?:buys?|spends?) (?:the )?most$/.test(q)){
    var by = dmCustSales(90), top = Object.keys(by).map(function(k){ return by[k]; }).filter(function(r){ return r.n > 0; }).sort(function(a, b){ return b.total - a.total; }).slice(0, 8);
    if(!top.length) return { text:'No sales are linked to customers in the last 90 days yet.' };
    return { text:'Your best customer in the last 90 days is ' + top[0].name + ' with ' + dgMoney(top[0].total) + '.', lines:top.map(function(r, i){ return (i + 1) + '. ' + r.name + ': ' + dgMoney(r.total) + ' in ' + r.n + ' sale(s)'; }) };
  }
  if(/^(?:lapsed|inactive|lost|quiet) customers$|^(?:who|which customers?|customers|show|list|find)\b.*\b(?:stopped (?:buying|coming|shopping)|not bought|haven't bought|have not bought|gone quiet|not been in|not come back|not shopped)\b/.test(q)){
    var all = dmCustSales(3650), cut = dgDay(-30).getTime(), lapsed = Object.keys(all).map(function(k){ return all[k]; }).filter(function(r){ return r.last && r.last < cut && r.n + 0 >= 0; }).sort(function(a, b){ return b.last - a.last; }).slice(0, 15);
    var cs = lapsed.map(function(r){ return { r:r, c:(State.customers || []).filter(function(c){ return c.id === r.id; })[0] }; }).filter(function(x){ return x.c; });
    if(!cs.length) return { text:'No customer has gone quiet for 30 days or more.' };
    return { text:cs.length + ' customer(s) have not bought in over 30 days.', lines:cs.slice(0, 6).map(function(x){ return x.c.name + ': last bought ' + new Date(x.r.last).toISOString().slice(0, 10); }), confirmLabel:'Write a friendly message', confirm:function(){
      var shop = btShop(), cards = cs.map(function(x){ var nm = String(x.c.name || 'there').split(/\s+/)[0]; return { head:x.c.name, sub:x.c.phone || 'No phone number on file', text:'Hello ' + nm + ', this is ' + shop + '. We have not seen you for a while and we miss you. We would love to serve you again. Thank you!', phone:x.c.phone || '', kind:'customer', id:x.c.id, rows:4 }; });
      setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Win customers back', 'Read each message, then open it in WhatsApp and tap send there. Only message customers who are happy to hear from you.', cards, null); }, 250); }, 300); return 'Opening the messages.'; } };
  }
  return null;
}
function docMarginRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:check|review|audit|show|list|find)(?: me)?(?: all)?(?: my| our| the)? (?:margins?|prices?|pricing|profit margins?|low margins?|products? (?:with|that have) (?:low|thin|no) (?:margin|profit)s?|products? (?:priced )?(?:below|under) cost)$|^(?:price|margin) (?:check|watch|review)$/.test(q)) return null;
  var ps = (State.products || []).filter(function(p){ return Number(p.costPrice) > 0 && Number(p.sellPrice) > 0 && !p.demo; }), mgOf = function(p){ return dpMargin(p, p.sellPrice, p.costPrice); }, vat = taxRegisteredOn(todayKey()), under = ps.filter(function(p){ return mgOf(p) < 0.005; }), thin = ps.filter(function(p){ return mgOf(p) >= 0.005 && mgOf(p) < 10; });
  if(!under.length && !thin.length) return { text:'No product sells at or below cost, and none has a margin under 10%.' };
  var rows = under.concat(thin).map(function(p){ return [p.name, Number(p.costPrice), Number(p.sellPrice), Math.round(mgOf(p) * 10) / 10 + '%', Math.ceil(Math.round(dpShelfPrice(p, p.costPrice * 1.2) * 1e6) / 1e4) / 100]; });
  return { text:under.length + ' product(s) sell at or below cost and ' + thin.length + ' have a margin under 10%' + (vat ? ' after VAT' : '') + '.', lines:rows.slice(0, 5).map(function(r){ return r[0] + ': cost ' + dgMoney(r[1]) + ', price ' + dgMoney(r[2]) + ' (' + r[3] + ')'; }), confirmLabel:'Open the list', confirm:function(){ docFetchSheet('Margin check', ['Product', 'Cost', 'Price', vat ? 'Margin after VAT' : 'Margin', vat ? 'Price at 20% on cost, with VAT' : 'Price at 20% on cost'], rows, 'margin-check', ''); return 'Here is the list. The last column is only a suggestion. Nothing was changed.'; } };
}
function docCashierWatchRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:cashier|staff|till) (?:watch|check|review|report)$|^(?:check|review|show|who)(?: me)?(?: the| my| our)? (?:refunds?(?: and| or|,)? ?(?:voids?)?|voids?|discounts?|cashiers?)(?: by (?:cashier|staff|person))?(?: this month)?$|^who (?:does|did|has) the most (?:refunds|voids|discounts)$/.test(q)) return null;
  var since = dgDay(-30).getTime(), by = {};
  (State.sales || []).forEach(function(s){ if(new Date(s.createdAt).getTime() < since) return; var n = s.cashierName || s.createdBy || 'Unknown', r = by[n] || (by[n] = { n:n, sales:0, refunds:0, voids:0, disc:0 });
    if(s.type === 'void') r.voids++; else if(s.refundOf) r.refunds++; else { r.sales++; if(s.discount && s.discount.amount) r.disc++; } });
  var rows = Object.keys(by).map(function(k){ return by[k]; }).filter(function(r){ return r.sales + r.refunds + r.voids > 0; }).sort(function(a, b){ return (b.refunds + b.voids + b.disc) - (a.refunds + a.voids + a.disc); });
  if(!rows.length) return { text:'No sales are recorded in the last 30 days.' };
  return { text:'Refunds, voids and discounts by cashier, last 30 days. This only shows counts. A high number is a reason to look, not proof of anything.', lines:rows.slice(0, 8).map(function(r){ var tot = r.sales + r.refunds + r.voids; return r.n + ': ' + r.sales + ' sale(s), ' + r.refunds + ' refund(s), ' + r.voids + ' void(s), ' + r.disc + ' discounted sale(s)'; }) };
}
function docChangeLogRequest(raw){
  var q = dmQ(raw), m = q.match(/^(?:who|what) (?:changed|edited|updated|deleted|removed|touched) (?:the )?(?:price (?:of |for )?|stock (?:of |for )?)?(.{2,60})$/) || q.match(/^(?:show|list|get)(?: me)?(?: the| my)? (?:recent |latest )?(?:changes|change log|activity log|audit log)(?: (?:for|of|on) (.{2,60}))?$/) || q.match(/^(?:what )?(?:changed|happened) (today|yesterday|this week)$/);
  if(!m) return null;
  var key = (m[1] || '').trim(), log = (State.auditLog || []).slice(); if(/^(today|yesterday|this week)$/.test(key)){ var d0 = key === 'today' ? dgDay(0) : key === 'yesterday' ? dgDay(-1) : dgDay(-6), d1 = key === 'yesterday' ? dgDay(0) : dgDay(1); log = log.filter(function(e){ var t = new Date(e.createdAt).getTime(); return t >= d0.getTime() && t < d1.getTime(); }); key = ''; }
  else if(key){ var k = key.toLowerCase(); log = log.filter(function(e){ return String(e.summary || '').toLowerCase().indexOf(k) > -1; }); }
  if(!log.length) return { text:'I found no changes in the log' + (key ? ' for ' + key : '') + '.' };
  return { text:log.length + ' change(s) found' + (key ? ' for ' + key : '') + '. The newest is by ' + (log[0].userName || 'System') + '.', lines:log.slice(0, 7).map(function(e){ return String(e.createdAt || '').slice(0, 16).replace('T', ' ') + ', ' + (e.userName || 'System') + ': ' + String(e.summary || e.action || '').slice(0, 90); }) };
}
function docCustomerMessageRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:message|whatsapp|text|write to|send(?: a message)? to|tell)\s+(?:all |all my |my |our )?(customers|clients|everyone|best customers|loyal customers)\s+(?:about|saying(?: that)?|that|to say|regarding)\s+(.{3,300})$/i);
  if(!m) return null;
  var best = /best|loyal/i.test(m[1]), topic = m[2].trim().replace(/^(?:that\s+)/i, ''), pool = (State.customers || []).filter(function(c){ return c.phone; });
  if(best){ var by = dmCustSales(90), ids = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return b.total - a.total; }).slice(0, 10).map(function(r){ return r.id; }); pool = pool.filter(function(c){ return ids.indexOf(c.id) > -1; }); }
  pool = pool.slice(0, 40); if(!pool.length) return { text:'No customer with a phone number was found to message.' };
  var shop = btShop(), tp = topic.charAt(0).toUpperCase() + topic.slice(1).replace(/\.$/, '');
  var cards = pool.map(function(c){ var nm = String(c.name || 'there').split(/\s+/)[0]; return { head:c.name, sub:c.phone, text:'Hello ' + nm + ', this is ' + shop + '. ' + tp + '. Thank you for supporting us!', phone:c.phone, kind:'customer', id:c.id, rows:4 }; });
  return { text:pool.length + ' message(s) are ready about: ' + topic + '. You send each one yourself.', confirmLabel:'Open the messages', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Customer messages', 'Read each message, edit it if you like, then open it in WhatsApp and tap send there. Only message customers who are happy to hear from you. Marketing and privacy rules are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.', cards, null); }, 250); }, 300); return 'Opening the messages.'; } };
}

function docEndDayRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:end of (?:the )?day|close (?:the |my )?(?:day|shop|books)|closing (?:report|summary|time)|day end|how did (?:we|i) do today|today'?s? (?:report|summary|takings)|end[- ]of[- ]day (?:report|summary))$/.test(q)) return null;
  /* the same figures as the End of day page, so refunds and voids are always taken off */
  var fig = btEodFigures(todayKey()), pay = fig.by, tot = mRound2(fig.revenue), prof = mRound2(fig.gross), td = dgSales(dgDay(0), dgDay(1)).filter(function(s){ return !s.refundOf; });
  var ex = (State.expenses || []).filter(function(e){ return String(e.createdAt || '').slice(0, 10) === todayKey(); }), et = ex.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0);
  var lines = ['Sales today: ' + td.length + ', ' + dgMoney(tot) + '. Gross profit' + (fig.vat ? ' without VAT' : '') + ': ' + dgMoney(prof) + '.'];
  var pk = Object.keys(pay).filter(function(k){ return pay[k] > 0; }); if(pk.length) lines.push('By payment: ' + pk.map(function(k){ return k + ' ' + dgMoney(pay[k]); }).join(', ') + '.');
  lines.push('Expenses recorded today: ' + dgMoney(et) + '.');
  try{ if(State.till && State.till.current) lines.push('Your till is still open. Count the cash and close it on the Till page.'); }catch(e){}
  try{ var lo = btLowList().length + btOutList().length; if(lo) lines.push(lo + ' product(s) are low or out. Say: what should I order.'); }catch(e){}
  var due = docRemindersDue(); if(due.length) lines.push('Open reminders: ' + due.slice(0, 3).map(function(x){ return x.t; }).join('; ') + '.');
  return { text:'End of day: ' + dgMoney(tot) + ' from ' + td.length + ' sale(s).', lines:lines };
}

/* ---- Blaze: cash up the till, birthdays and loyalty, and the profit and loss in plain words ---- */
function dtTill(){ try{ return State.till && State.till.current; }catch(e){ return null; } }
function dtExpected(session, payout){ var t = tillTotals(session.id); var now = (State.tillSessions || []).find(function(x){ return x.id === session.id; }) || session; return mRound2(tillExpected(now, t) - (payout || 0)); }
function docTillFill(sess, counted, payout){
  setTimeout(function(){ closeModal(); setTimeout(function(){ openCloseTillSheet(sess); setTimeout(function(){ try{ [['tcPayout', payout], ['tcCounted', counted]].forEach(function(x){ var e = document.getElementById(x[0]); if(e && x[1]){ e.value = x[1]; e.dispatchEvent(new Event('input', { bubbles:true })); } }); }catch(e){} }, 400); }, 250); }, 300);
}
function docTillRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), q = t.toLowerCase(), m;
  var asks = /^(?:please\s+)?(?:close|cash up|count|close up|do)(?: (?:my|the|our))?(?: (?:till|drawer|register|cash up|cash-up|cashup))?$|^(?:cash[- ]?up|closing the till|close the till|how much (?:cash )?should (?:be )?(?:is )?in (?:the |my )?(?:till|drawer))$/.test(q);
  var cnt = q.match(/^(?:i\s+)?(?:counted|count is|there is|there's|we have|i have|it is|it's)\s+(?:n\$|nad\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:n\$|nad|dollars?)?\s+(?:in )?(?:the |my )?(?:till|drawer|register|cash)(?:\s+and\s+(?:paid out|payout|took out)\s+(?:n\$|nad\s*)?(\d+(?:[.,]\d{1,2})?))?$/) || q.match(/^(?:the )?(?:till|drawer|cash) (?:is|has|count is)\s+(?:n\$|nad\s*)?(\d+(?:[.,]\d{1,2})?)$/);
  if(!asks && !cnt) return null;
  var sess = dtTill(); if(!sess) return { text:'No till is open, so there is nothing to cash up. Open one on the Till page first.' };
  var payout = cnt && cnt[2] ? parseFloat(String(cnt[2]).replace(',', '.')) : 0, exp = dtExpected(sess, payout), tt = tillTotals(sess.id);
  var base = ['Opening float ' + dgMoney(sess.openingFloat || 0) + ', cash sales ' + dgMoney(tt.totals.cash) + ', card ' + dgMoney(tt.totals.card) + (tt.cashBack ? ', cash back ' + dgMoney(tt.cashBack) : '') + '.'];
  if(!cnt && tillBlind(sess)) return { text:'Count the cash in the drawer first, then type it on the close screen. Pesa shows what should be there after your count.', confirmLabel:'Open the close screen', confirm:function(){ docTillFill(sess); return 'Opening the close screen. Count, type the cash and confirm there.'; } };
  if(!cnt) return { text:'The drawer should hold ' + dgMoney(exp) + ' if nothing was paid out. Count the cash and tell me: counted 1250 in the drawer.', lines:base, confirmLabel:'Open the close screen', confirm:function(){ setTimeout(function(){ closeModal(); setTimeout(function(){ openCloseTillSheet(sess); }, 250); }, 300); return 'Opening the close screen. Count, type the cash and confirm there.'; } };
  if(tillBlind(sess)) return { text:'You counted ' + dgMoney(parseFloat(String(cnt[1]).replace(',', '.'))) + '. I will put it on the close screen. Pesa shows the difference there after you tap I have counted.', confirmLabel:'Open the close screen', confirm:function(){ docTillFill(sess, parseFloat(String(cnt[1]).replace(',', '.')), payout); return 'Opening the close screen with your count filled in. Check it and tap I have counted yourself.'; } };
  var counted = parseFloat(String(cnt[1]).replace(',', '.')), v = mRound2(counted - exp), lim = 0; try{ lim = tillVarianceLimit(); }catch(e){}
  var word = Math.abs(v) < 0.01 ? 'It balances.' : v < 0 ? 'The cash is short by ' + dgMoney(Math.abs(v)) + '.' : 'The cash is over by ' + dgMoney(v) + '.';
  return { text:'Expected ' + dgMoney(exp) + ', counted ' + dgMoney(counted) + '. ' + word + (Math.abs(v) >= lim && lim > 0 ? ' A difference this size needs a reason on the close screen. A difference is a warning to look into, not a finding about anyone.' : ''), lines:base, confirmLabel:'Open the close screen', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ openCloseTillSheet(sess); setTimeout(function(){ try{ var c = document.getElementById('tcCounted'), po = document.getElementById('tcPayout'); if(po && payout){ po.value = payout; po.dispatchEvent(new Event('input', { bubbles:true })); } if(c){ c.value = counted; c.dispatchEvent(new Event('input', { bubbles:true })); } }catch(e){} }, 400); }, 250); }, 300);
    return 'Opening the close screen with your count filled in. Check it and tap Confirm cash-up yourself.'; } };
}
function dbMem(){ var m = dlMem(); if(!m.bdays) m.bdays = {}; return m; }
function dbParse(txt){
  var mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], x = String(txt || '').toLowerCase(), a = x.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/), b = x.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  var mo, d; if(a){ d = +a[1]; mo = mon.indexOf(a[2]) + 1; } else if(b){ d = +b[2]; mo = mon.indexOf(b[1]) + 1; } else return null;
  if(!(d >= 1 && d <= 31 && mo >= 1)) return null; return String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
function dbNice(k){ var mon = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; return +k.slice(3) + ' ' + mon[+k.slice(0, 2) - 1]; }
function docBirthdayRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), q = t.toLowerCase(), m;
  if((m = t.match(/^(?:please\s+)?(?:remember |note |save |set |record )?(?:that\s+)?(.{2,50}?)(?:'s|s')?\s+birthday\s+(?:is|on|=|:)\s+(?:on\s+)?(.{3,30})$/i))){
    var cu = docCustomer(m[1].replace(/^(?:the\s+|my\s+|customer\s+)/i, '')).one, key = dbParse(m[2]); if(!cu) return null; if(!key) return { text:'I did not understand the date. Say it like: Maria birthday is 5 March.' };
    return { text:'Save ' + cu.name + '\'s birthday as ' + dbNice(key) + '? Birthdays are personal details: only keep them if the customer is happy for you to.', confirmLabel:'Save it', confirm:function(){ var mm = dbMem(); mm.bdays[cu.id] = key; dlSave(mm); return 'Saved. I will remind you before it.'; } };
  }
  if(!/^(?:please\s+)?(?:who has|whose|any|show|list|what|which)?\s*(?:customer )?(?:birthdays?|birthday messages?)(?: (?:today|this week|this month|next week|coming up|soon))?$|^(?:write|draft|prepare|send|make)(?: me)? (?:the |my |all )?(?:customer )?birthday (?:messages?|wishes)(?: for (?:today|this week|this month))?$|^(?:who has a birthday|whose birthday is) (?:today|this week|this month|soon)$/.test(q)) return null;
  var mm2 = dbMem(), today = dgDay(0), span = /month/.test(q) ? 31 : /today/.test(q) ? 1 : 8, hits = [];
  Object.keys(mm2.bdays).forEach(function(id){ var c = (State.customers || []).filter(function(x){ return x.id === id; })[0]; if(!c) return; var k = mm2.bdays[id]; for(var i = 0; i < span; i++){ var d = dgDay(i), kk = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if(kk === k){ hits.push({ c:c, days:i, k:k }); break; } } });
  hits.sort(function(a, b){ return a.days - b.days; });
  if(!hits.length) return { text:Object.keys(mm2.bdays).length ? 'No customer birthday in that time.' : 'No birthdays are saved yet. Say: Maria birthday is 5 March.' };
  var shop = btShop(), cards = hits.map(function(h){ var nm = String(h.c.name || 'there').split(/\s+/)[0]; return { head:h.c.name + ': ' + (h.days === 0 ? 'today' : dbNice(h.k)), sub:h.c.phone || 'No phone number on file', text:'Happy birthday ' + nm + '! From all of us at ' + shop + ', we wish you a wonderful day. Thank you for being our customer.', phone:h.c.phone || '', kind:'customer', id:h.c.id, rows:3 }; });
  return { text:hits.length + ' birthday(s): ' + hits.slice(0, 3).map(function(h){ return h.c.name + ' (' + (h.days === 0 ? 'today' : dbNice(h.k)) + ')'; }).join(', ') + '.', confirmLabel:'Write the wishes', confirm:function(){ setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Birthday wishes', 'Read each message, then open it in WhatsApp and tap send there.', cards, null); }, 250); }, 300); return 'Opening the messages.'; } };
}
function docLoyaltyRequest(raw){
  var q = dmQ(raw); if(!/^(?:who|show|list|what|which)?\s*(?:are |is |has )?(?:my |our |the )?(?:loyalty|points|rewards?)(?: (?:leaderboard|board|ranking|list|customers|balances?|points))?(?: (?:most|top))?$|^(?:who has|which customers? (?:has|have)) the most (?:loyalty )?points$|^(?:top|best) (?:loyalty )?(?:points|rewards?) customers$|^(?:gold|silver) customers$/.test(q)) return null;
  var board = (State.customers || []).filter(function(c){ return loyPoints(c) > 0 || (c.pointsEarnedTotal || 0) > 0; }).sort(function(a, b){ return loyPoints(b) - loyPoints(a); });
  if(/^(gold|silver) customers$/.test(q)){ var tier = q.split(' ')[0].charAt(0).toUpperCase() + q.split(' ')[0].slice(1); board = board.filter(function(c){ return loyTier(c) === tier; }); }
  if(!board.length) return { text:'No customer has loyalty points yet.' };
  return { text:board[0].name + ' has the most points: ' + loyPoints(board[0]) + ' (' + loyTier(board[0]) + ').', lines:board.slice(0, 8).map(function(c, i){ return (i + 1) + '. ' + c.name + ': ' + loyPoints(c) + ' points, ' + loyTier(c); }) };
}
function docPlainPlRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:explain|tell me|show me|give me|read)(?: me)?(?: (?:the|my|our))? (?:profit and loss|profit & loss|p ?& ?l|p and l|income statement)(?: (?:in )?(?:plain|simple)(?: words| english| terms)?)?(?: (?:for )?(?:this month|last month|this year))?$|^(?:did i|did we|have i|have we) (?:make|made) (?:a |any )?(?:profit|money)(?: (?:this month|last month|this year))?$|^(?:am i|are we) (?:making|in) (?:a )?(?:profit|loss)(?: (?:this month|last month))?$|^(?:plain|simple)(?: words)? (?:profit and loss|p ?& ?l)$/.test(q)) return null;
  var yr = /this year/.test(q), last = /last month/.test(q), now = new Date(), a, b, label;
  if(yr){ a = new Date(now.getFullYear(), 0, 1); b = new Date(); label = 'this year'; } else if(last){ a = new Date(now.getFullYear(), now.getMonth() - 1, 1); b = new Date(now.getFullYear(), now.getMonth(), 0); label = 'last month'; } else { a = new Date(now.getFullYear(), now.getMonth(), 1); b = new Date(); label = 'this month'; }
  var pa = new Date(a.getFullYear(), a.getMonth() - 1, 1), pb = new Date(a.getFullYear(), a.getMonth(), 0), cap = yr ? null : { a:pa, b:pb };
  return { text:'Explain your profit and loss for ' + label + ' in plain words, from your books?', confirmLabel:'Explain it', confirm:function(){
    return Promise.resolve().then(function(){ return acctGather(); }).then(function(G){
      var B = acctBuild(G), V = acctView(G, B, todayKey(a), todayKey(b)).pl, P = cap ? acctView(G, B, todayKey(cap.a), todayKey(cap.b)).pl : null, rows = [], M = function(x){ return dgMoney(x); };
      var gm = V.revenue > 0 ? Math.round(V.grossProfit / V.revenue * 100) : 0, nm = V.revenue > 0 ? Math.round(V.net / V.revenue * 100) : 0;
      rows.push(['Headline', V.net >= 0 ? 'You made a profit of ' + M(V.net) + ' ' + label + '.' : 'You made a loss of ' + M(Math.abs(V.net)) + ' ' + label + '.']);
      rows.push(['Sales', 'You sold ' + M(V.revenue) + ' worth of goods.']);
      rows.push(['Cost of goods', 'What that stock cost you was ' + M(V.cogs) + (V.wastage ? ', and ' + M(V.wastage) + ' was lost to wastage.' : '.')]);
      rows.push(['Gross profit', 'That leaves ' + M(V.grossProfit) + ', which is ' + gm + ' cents of every N$1 you sold.']);
      var top = V.expenses.slice().sort(function(x, y){ return y.amount - x.amount; }).slice(0, 3);
      rows.push(['Running costs', 'Your running costs were ' + M(V.opex) + (top.length ? ', mostly ' + top.map(function(e){ return e.name + ' (' + M(e.amount) + ')'; }).join(', ') + '.' : '.')]);
      rows.push(['Bottom line', 'After all costs you kept ' + nm + ' cents of every N$1 you sold.']);
      if(P) rows.push(['Compared with the month before', P.revenue > 0 || P.net !== 0 ? 'Sales were ' + dgPct(V.revenue, P.revenue) + ' and the result was ' + M(V.net) + ' against ' + M(P.net) + '.' : 'There is no book data for the month before.']);
      rows.push(['Please note', 'These figures come from the books Pesa keeps for you. They are not audited and tax treatment is to be confirmed with the relevant legal bodies, authorities and entities of Namibia and your accountant.']);
      docFetchSheet('Profit and loss in plain words, ' + label, ['Topic', 'In plain words'], rows, 'profit-loss-plain', ''); return rows[0][1] + ' The full explanation is open.';
    }, function(){ return 'I could not read the books just now. Open the Accountant page and try again.'; }); } };
}

/* ---- Blaze: new prices when a cost changes, a stock count sheet,  ---- */
function dpRound(x){ return Math.max(0.05, Math.round(x * 20) / 20); }
function docCostChangeRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:the\s+)?(?:cost|buying price|cost price|supplier price)(?: of| for)?\s+(.{2,60}?)\s+(?:is now|is|went up to|goes up to|went to|changed to|has changed to|rose to|is up to|=|:)\s+(?:n\$|nad\s*)?(\d+(?:[.,]\d{1,2})?)(?:\s+(?:keep|and keep|keeping)\s+(?:my |the )?margin)?$/i) || t.match(/^(?:please\s+)?(.{2,60}?)\s+(?:now )?costs? (?:me )?(?:n\$|nad\s*)?(\d+(?:[.,]\d{1,2})?)(?: now| from (?:my )?supplier)?$/i);
  if(!m) return null;
  var cashier = false; try{ cashier = isCashier(); }catch(e){} var f = docFindProducts(m[1].replace(/^(the|my)\s+/i, '')); if(f.length !== 1) return null;
  if(cashier) return { text:'Only a manager or the owner can change prices.' };
  var pr = f[0], nc = parseFloat(String(m[2]).replace(',', '.')), oc = Number(pr.costPrice) || 0, os = Number(pr.sellPrice) || 0;
  if(!(nc > 0)) return null;
  var mg = oc > 0 ? dpMargin(pr, os, oc) / 100 : 0;   // what is kept after VAT
  if(!(mg > 0)) return { text:pr.name + ' has no usable cost and price to keep a margin from. Set the price yourself, or tell me: set the price of ' + pr.name + ' to 20.' };
  var ns = dpRound(os * nc / oc);   // the same margin, with or without VAT
  return { text:pr.name + ': cost from ' + dgMoney(oc) + ' to ' + dgMoney(nc) + '. To keep your ' + Math.round(mg * 100) + '% margin, the price goes from ' + dgMoney(os) + ' to ' + dgMoney(ns) + '. Update both?', confirmLabel:'Update cost and price', confirm:function(){
    _docPriceUndo = [{ id:pr.id, old:os }]; refs.products.doc(pr.id).update({ costPrice:nc, sellPrice:ns }); try{ logAudit('update', 'product', pr.id, pr.name + ' cost ' + dgMoney(oc) + ' to ' + dgMoney(nc) + ', price ' + dgMoney(os) + ' to ' + dgMoney(ns)); }catch(e){}
    return pr.name + ' now costs ' + dgMoney(nc) + ' and sells for ' + dgMoney(ns) + '. Say undo prices to put the price back.'; } };
}
function docPriceTargetRequest(raw){
  var q = dmQ(raw), m = q.match(/^(?:please\s+)?(?:suggest|show|give me|work out|calculate|what are)(?: me)?(?: (?:new|the|my))? (?:prices?|selling prices?)(?: (?:at|for|with|to give)(?: a)?)? (\d{1,2})(?:\s*%| percent)? (?:margin|profit|markup on selling price)$/);
  if(!m) return null; var target = +m[1] / 100; if(!(target > 0 && target < 0.8)) return { text:'Pick a margin between 1 and 79 percent, for example: suggest prices at 25% margin.' };
  var rows = (State.products || []).filter(function(p){ return Number(p.costPrice) > 0 && Number(p.sellPrice) > 0 && !p.demo; }).map(function(p){ var mg = dpMargin(p, p.sellPrice, p.costPrice) / 100, np = dpRound(dpShelfPrice(p, p.costPrice / (1 - target))); return { p:p, mg:mg, np:np }; }).filter(function(r){ return r.mg < target - 0.005; }).sort(function(a, b){ return a.mg - b.mg; });
  if(!rows.length) return { text:'Every product already earns ' + m[1] + '% or more.' };
  return { text:rows.length + ' product(s) earn less than ' + m[1] + '%. The most thin is ' + rows[0].p.name + '.', lines:rows.slice(0, 5).map(function(r){ return r.p.name + ': ' + Math.round(r.mg * 100) + '% now, ' + dgMoney(r.p.sellPrice) + ' would become ' + dgMoney(r.np); }), confirmLabel:'Open the list', confirm:function(){ docFetchSheet('Prices at ' + m[1] + '% margin', ['Product', 'Cost', 'Price now', taxRegisteredOn(todayKey()) ? 'Margin now, after VAT' : 'Margin now', taxRegisteredOn(todayKey()) ? 'Suggested price, with VAT' : 'Suggested price'], rows.map(function(r){ return [r.p.name, Number(r.p.costPrice), Number(r.p.sellPrice), Math.round(r.mg * 1000) / 10 + '%', r.np]; }), 'price-suggestions', ''); return 'Here is the list. These are suggestions only. Nothing was changed.'; } };
}
function docCountSheetRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:open|show|start|give me|make|print)?\s*(?:the |a |my )?(?:stock ?count|stock ?take|count) (?:sheet|list|form|page)$|^(?:count|check) (?:my )?(?:stock|shelves) (?:one by one|item by item|on a sheet)$/.test(q)) return null;
  var cashier = false; try{ cashier = isCashier(); }catch(e){} if(cashier) return { text:'Only a manager or the owner can change stock counts.' };
  var list = (State.products || []).filter(function(p){ return p.stockQty != null && !p.demo; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).slice(0, 120);
  if(!list.length) return { text:'You have no products with stock to count yet.' };
  return { text:'Open the count sheet for ' + list.length + ' product(s)? Type what you count. Nothing changes until you apply it.', confirmLabel:'Open the sheet', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ openCountSheet(list); }, 250); }, 300); return 'Opening the count sheet.'; } };
}
function openCountSheet(list){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Stock count') + '</h2></div><div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + esc(tr('Type the number you count. Leave a row empty to skip it. Differences are shown before anything changes.')) + '</div>' +
    '<div id="scRows">' + list.map(function(p, i){ return '<div class="field-row" style="align-items:center;margin-bottom:6px;"><div style="flex:1;"><b>' + esc(p.name) + '</b><div style="font-size:11.5px;color:var(--text-muted);">' + esc(tr('System')) + ': ' + (Number(p.stockQty) || 0) + '</div></div><input data-sc="' + i + '" type="number" inputmode="numeric" min="0" step="1" style="width:90px;"><span data-scd="' + i + '" style="width:60px;font-size:12px;"></span></div>'; }).join('') + '</div>' +
    '<div id="scMsg" style="font-size:12.5px;margin:8px 0;"></div><div class="actions"><button class="btn btn-primary" id="scApply" type="button">' + tr('Apply counts') + '</button><button class="btn btn-ghost" id="scX" type="button">' + tr('Close') + '</button></div>');
  function diffs(){ var out = []; ov.querySelectorAll('[data-sc]').forEach(function(inp){ var i = +inp.getAttribute('data-sc'), d = ov.querySelector('[data-scd="' + i + '"]'), v = inp.value.trim(); if(v === '' || isNaN(+v) || +v < 0){ d.textContent = ''; return; } var dif = Math.round(+v) - (Number(list[i].stockQty) || 0); d.textContent = dif === 0 ? '=' : (dif > 0 ? '+' : '') + dif; d.style.color = dif === 0 ? 'var(--text-muted)' : dif < 0 ? '#c0392b' : '#1E8449'; if(dif !== 0) out.push({ p:list[i], n:Math.round(+v), old:Number(list[i].stockQty) || 0 }); }); return out; }
  ov.addEventListener('input', diffs);
  var armed = false, ap = ov.querySelector('#scApply');
  ap.addEventListener('click', function(){
    var ch = diffs(); if(!ch.length){ ov.querySelector('#scMsg').textContent = tr('Nothing to change.'); return; }
    if(!armed){ armed = true; ap.textContent = tr('Tap again to confirm') + ' (' + ch.length + ')'; ov.querySelector('#scMsg').textContent = ch.slice(0, 5).map(function(c){ return c.p.name + ': ' + c.old + ' to ' + c.n; }).join(', ') + (ch.length > 5 ? ' and ' + (ch.length - 5) + ' more' : '') + '.'; setTimeout(function(){ armed = false; ap.textContent = tr('Apply counts'); }, 6000); return; }
    ch.forEach(function(c){ refs.products.doc(c.p.id).update({ stockQty:c.n }); try{ logAudit('update', 'stocktake', c.p.id, c.p.name + ' counted ' + c.n + ' (was ' + c.old + ') by ' + (State.session ? State.session.name : '')); }catch(e){} });
    try{ checkLowStockAlerts(ch.map(function(c){ return { product:c.p, newQty:c.n }; })); }catch(e){}
    toast(tr('Stock updated') + ': ' + ch.length); closeModal();
  });
  ov.querySelector('#scX').addEventListener('click', closeModal);
}
/* ---- Blaze: customer statements, what you owe suppliers, and a plan for the day ---- */
/** letters, reminders and notices made to the end: the text is written (by Blaze when the owner gave only a topic), turned into a PDF and the preview and Download as screen opens */
function docFinishLetter(title, text, ask, filename){
  function done(t){ docFinishPdf(title, fmtDateNice(todayKey()), function(){ return docPdf(t); }, filename); }
  if(ask && aiReady()){
    toast(tr('Blaze is writing it, this can take a few minutes on a small computer.'));
    aiAsk(ask).then(function(a){ done(a && a.text ? a.text : text); }, function(){ done(text); });
  } else done(text);
}
/** a customer statement made to the end for the last 30, 90 or 365 days (90 when no period was said) */
function docFinishStatement(c, days){
  toast(tr('Loading'));
  customerLedgerOnce(c.id).then(function(led){
    var d = new Date(); d.setDate(d.getDate() - days);
    var S = statementBuild(c, led, todayKey(d), todayKey());
    return Promise.resolve(ensureJsPDF()).then(function(ready){
      return ready ? statementPdf(c, S) : null;
    }).then(function(doc){
      if(!doc){ openStatementSheet(c); toast(tr('Could not make the PDF yet. Tap Download when you are online.')); return; }
      try{ logAudit('other', 'statement', c.id, 'Statement of account made for ' + c.name + ' by Pesa AI Assistant'); }catch(e){}
      return saveGeneratedPdf(doc, 'statement-' + c.name.replace(/\s+/g, '-') + '-' + todayKey() + '.pdf').then(function(ok){ if(ok) toast(tr('Statement downloaded')); });
    });
  }).catch(function(){ openStatementSheet(c); });
}
function docStatementRequest(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:open |show |get |make |give me |print |send |prepare |write )?(?:me )?(?:a |an |the )?(?:customer )?(?:statement|statement of account|account statement)(?: (?:for|of|to))\s+(.{2,50})$/i) || t.match(/^(?:please\s+)?(?:open |show |get )?(.{2,50}?)(?:'s|s')?\s+(?:statement|account statement|statement of account)$/i);
  if(!m){
    var fc = /\bstatement\b/i.test(t) ? docFindCustomerIn(t) : null; if(!fc) return null;
    m = [t, fc.c.name + (String(fc.after).match(/\s+last\s+(?:30\s+days|90\s+days|12\s+months|year)\s*$/i) || [''])[0]];
  }
  var per = String(m[1]).match(/\s+(?:for\s+)?(?:the\s+)?last\s+(30\s+days|90\s+days|12\s+months|year)\s*$/i), days = per ? (/^30/.test(per[1]) ? 30 : /^90/.test(per[1]) ? 90 : 365) : 90, nm = per ? String(m[1]).slice(0, per.index) : m[1];
  var who = docCustomer(String(nm).replace(/^(?:the|my|customer)\s+/i, '')).one; if(!who) return null;
  return { text:'Make the statement of account for ' + who.name + ' (balance ' + dgMoney(who.balance || 0) + ', last ' + (days === 365 ? '12 months' : days + ' days') + ') and get the PDF ready?', confirmLabel:'Make statement', confirm:function(){ setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishStatement(who, days); }, 250); }, 300); return 'Making the statement now.'; } };
}
function dsOwed(){
  var out = []; (State.suppliers || []).forEach(function(sp){ var d; try{ d = rcSupplierData(sp.id); }catch(e){ return; } if(d && d.owed > 0.004){ var invs = (State.supplierInvoices || []).filter(function(i){ return i.supplierId === sp.id; }).sort(function(a, b){ return String(a.date).localeCompare(String(b.date)); }); out.push({ sp:sp, owed:d.owed, oldest:invs.length ? invs[0].date : '' }); } });
  return out.sort(function(a, b){ return b.owed - a.owed; });
}
function docSupplierOwedRequest(raw){
  var q = dmQ(raw);
  if(/^(?:please\s+)?(?:who|what|how much) do (?:i|we) owe(?: (?:my |our |the )?suppliers?)?$|^(?:what|how much) (?:do (?:i|we) owe|is owed to) (?:my |our |the )?suppliers?$|^supplier (?:balances?|payments?|debts?|payables?|payments? due)$|^(?:payments? due|bills? (?:to pay|due))$/.test(q)){
    var ow = dsOwed(); if(!ow.length) return { text:'You owe no supplier anything according to the invoices and payments recorded.' };
    var tot = ow.reduce(function(a, x){ return a + x.owed; }, 0);
    return { text:'You owe ' + ow.length + ' supplier(s) ' + dgMoney(tot) + ' in total, going by the invoices and payments recorded.', lines:ow.slice(0, 8).map(function(x){ return x.sp.name + ': ' + dgMoney(x.owed) + (x.oldest ? ', oldest invoice ' + x.oldest : ''); }), confirmLabel:'Write to the suppliers', confirm:function(){
      var shop = btShop(), cards = ow.map(function(x){ var nm = x.sp.contact || x.sp.name || 'there'; return { head:x.sp.name + ': ' + dgMoney(x.owed), sub:x.sp.phone || 'No phone number on file', text:'Hello ' + nm + ', this is ' + shop + '. Our records show we owe you ' + dgMoney(x.owed) + '. Please send us your latest statement so we can match it with our books. Thank you.', phone:x.sp.phone || '', email:x.sp.email || '', subject:'Statement request from ' + shop, kind:'supplier', id:x.sp.id, rows:4 }; });
      setTimeout(function(){ closeModal(); setTimeout(function(){ dsSheet('Supplier statements', 'This asks each supplier for a statement so you can match it. It does not promise a payment date. Open each in WhatsApp or email and send it yourself.', cards, null); }, 250); }, 300); return 'Opening the messages.'; } };
  }
  return null;
}
function docPlanRequest(raw){
  var q = dmQ(raw); if(!/^(?:please\s+)?(?:what should i do(?: today| now| first)?|plan my day|my plan(?: for (?:today|the day))?|today'?s? plan|what(?:'s| is) (?:on|up) today|what needs (?:my )?attention(?: today)?|to do today|my day|what now|morning plan|where do i start)$/.test(q)) return null;
  var steps = [];
  var due = docRemindersDue(); due.slice(0, 3).forEach(function(x){ steps.push('Reminder: ' + x.t); });
  try{ var mm = dbMem(), k = String(new Date().getMonth() + 1).padStart(2, '0') + '-' + String(new Date().getDate()).padStart(2, '0'); Object.keys(mm.bdays).forEach(function(id){ if(mm.bdays[id] === k){ var c = (State.customers || []).filter(function(x){ return x.id === id; })[0]; if(c) steps.push('Birthday today: ' + c.name + '. Say: birthday messages.'); } }); }catch(e){}
  try{ if(State.till && !State.till.current && !isCashier()){ /* no till check for owners */ } }catch(e){}
  try{ var ex = btExpiryList().filter(function(x){ return x.days <= 3; }); if(ex.length) steps.push(ex.length + ' product(s) expire within 3 days: ' + ex.slice(0, 2).map(function(x){ return x.p.name; }).join(', ') + '. Sell or mark them down.'); }catch(e){}
  try{ var rs = reorderSuggestions(); if(rs.length) steps.push('Order stock: ' + rs.length + ' product(s) are running low, starting with ' + rs[0].product.name + '. Say: order from my suppliers.'); }catch(e){}
  var owe = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }).sort(function(a, b){ return b.balance - a.balance; }); if(owe.length) steps.push('Follow up ' + owe.length + ' debtor(s), biggest is ' + owe[0].name + ' (' + dgMoney(owe[0].balance) + '). Say: chase debtors.');
  var so = dsOwed(); if(so.length) steps.push('You owe ' + so.length + ' supplier(s) ' + dgMoney(so.reduce(function(a, x){ return a + x.owed; }, 0)) + '. Say: who do I owe.');
  try{ var hi = agentRiskFindings().filter(function(f){ return f.level === 'high'; }); if(hi.length) steps.push('Look at: ' + hi[0].title + '.'); }catch(e){}
  var td = dgSales(dgDay(0), dgDay(1)); if(!td.length && new Date().getHours() >= 10) steps.push('No sale has been recorded yet today.');
  if(!steps.length) return { text:'Nothing needs your attention right now. A good time to count stock or message your best customers.' };
  return { text:'Here is your plan, most important first.', lines:steps.slice(0, 8).map(function(x, i){ return (i + 1) + '. ' + x; }) };
}

/* ---- Teach Blaze a routine: "when I say close up, do end of day then chase debtors". Read only steps run and show their answers; steps that
 * change something are listed for the owner to say and confirm one by one, so a routine can never change data by itself. ---- */
/** ready made routines; a routine you teach with the same name wins */
var DEFAULT_ROUTINES = { 'close up':['end of day', 'cash up the till', 'show debtors', 'what should i order'], 'close up the shop':['end of day', 'cash up the till', 'show debtors', 'what should i order'], 'closing routine':['end of day', 'cash up the till', 'show debtors', 'what should i order'],
  'open up':['plan my day', 'show low stock'], 'open up the shop':['plan my day', 'show low stock'], 'opening routine':['plan my day', 'show low stock'] };
function docMacroRequest(raw, depth){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), q = dlNorm(t), m;
  if((m = t.match(/^(?:please\s+)?(?:(?:teach|learn|remember|save)(?: blaze| this| a routine)?[:,]?\s*)?(?:a routine\s*:?\s*)?when i say\s+["“']?(.{2,40}?)["”']?\s*[,:]?\s*(?:you |blaze )?(?:do|run|show|give me|tell me)\s+(.{3,300})$/i)) || (m = t.match(/^(?:please\s+)?(?:make|create|add)(?: a| me a)? routine(?: called| named)?\s+["“']?(.{2,40}?)["”']?\s*(?:that does|to do|:|with)\s+(.{3,300})$/i))){
    var name = dlNorm(m[1]), steps = m[2].split(/\s*(?:,\s*then|\bthen\b|;|,|\band then\b)\s*/i).map(function(x){ return x.trim().replace(/[.]+$/, ''); }).filter(Boolean).slice(0, 6);
    if(!name || !steps.length) return null;
    if(/^(?:yes|no|ok|okay|stop|cancel|undo|done|hello|hi|hey|help)$/.test(name)) return { text:'That word is too common to use as a routine name. Pick something like: close up, monday check.' };
    var bad = steps.filter(function(x){ return /^(?:log ?out|sign ?out|delete|erase|clear (?:all|sales)|wipe|reset|remove)\b/i.test(x); }); if(bad.length) return { text:'A routine cannot include "' + bad[0] + '". Logging out and deleting always need you to ask for them yourself.' };
    return { text:'Teach me the routine "' + name + '": ' + steps.join(', then ') + '?', confirmLabel:'Save routine', confirm:function(){ var mm = dlMem(); mm.macros[name] = steps; dlSave(mm); return 'Learned. Say "' + name + '" and I will run it.'; } };
  }
  if(/^(?:what|which) routines? (?:do you know|have i taught you|are saved)$|^(?:my )?routines$|^list (?:my )?routines$/.test(q)){ var ks = Object.keys(dlMem().macros || {}); return { text:ks.length ? 'I know ' + ks.length + ' routine(s).' : 'You have not taught me any routines. Say: when I say close up, do end of day then chase debtors.', lines:ks.map(function(k){ return k + ': ' + dlMem().macros[k].join(', then '); }) }; }
  if((m = t.match(/^(?:forget|delete|remove) (?:the )?routine\s+["“']?(.{2,40}?)["”']?$/i))){ var nm = dlNorm(m[1]); if(!dlMem().macros[nm]) return { text:'I do not know a routine called ' + nm + '.' }; return { text:'Forget the routine "' + nm + '"?', confirm:function(){ var mm = dlMem(); delete mm.macros[nm]; dlSave(mm); return 'Forgotten.'; } }; }
  var mkey = q.replace(/^(?:run |do |start )(?:the )?(?:routine )?/, '').replace(/^(?:please )/, ''), mac = (dlMem().macros || {})[mkey] || DEFAULT_ROUTINES[mkey]; if(!mac || (depth || 0) > 0) return null; q = mkey;
  var lines = [], pend = [], ran = 0;
  mac.forEach(function(st){ var r; try{ r = docsAiParse(st, 1); }catch(e){ r = null; } if(!r || /^I did not understand/.test(r.text || '')){ lines.push(st + ': I could not do this step.'); return; }
    var viewOnly = r.confirm && !r.run && !r.page && !r.go && /^Open (?:to download or print|order list|list|the list)$/.test(r.confirmLabel || '');
    if((r.confirm && !viewOnly) || r.run || r.page || r.go){ pend.push(st); lines.push(st + ': needs you. Say it and confirm.'); return; }
    ran++; lines.push(st + ': ' + r.text); (r.lines || []).slice(0, 3).forEach(function(l){ lines.push('   ' + l); }); });
  return { text:'Routine "' + q + '": ' + ran + ' step(s) done' + (pend.length ? ', ' + pend.length + ' for you to confirm.' : '.'), lines:lines.slice(0, 14) };
}


/** "read out my end of day", "say my plan out loud": Blaze answers as usual and also speaks the answer */
function docReadAloudRequest(raw, depth){
  if((depth || 0) > 0) return null;
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:read(?: me)? out|read me|read aloud|say out loud|speak|say)\s+(.{3,160}?)(?:\s+(?:out loud|aloud))?$/i) || t.match(/^(?:please\s+)?read\s+(.{3,160}?)\s+(?:out loud|aloud)$/i) || t.match(/^(?:please\s+)?(.{3,160}?)\s+(?:out loud|aloud)$/i);
  if(!m) return null;
  var inner = m[1].replace(/^(?:me\s+)?(?:(?:the|my)\s+)?/i, '').trim();
  if(!inner || /\b(?:when|as soon as|after) i (?:open|start|sign in|log in|come in)\b/i.test(inner)) return null;
  var r = null; [m[1].replace(/^me\s+/i, '').trim(), inner].forEach(function(c){ if(r && !/^I did not understand/.test(r.text || '')) return; try{ r = docsAiParse(c, 1); }catch(e){ r = null; } });
  if(!r || /^I did not understand/.test(r.text || '') || r.confirm || r.run || r.page || r.go) return null;
  var spoken = [r.text].concat((r.lines || []).slice(0, 8)).join('. ').replace(/\s+/g, ' ');
  var ok = false; try{ ok = typeof agSpeak === 'function' ? agSpeak(spoken) : false; }catch(e){}
  r.text = r.text + (ok ? '' : ' (I could not speak on this phone, so here it is in writing.)');
  return r;
}
/** one place to see and remove everything Blaze has learned */
function openMemorySheet(){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('What Blaze has learned') + '</h2></div><div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + esc(tr('Tap the cross to make Blaze forget one thing. Nothing here is shared.')) + '</div><div id="bmBody"></div><div class="actions"><button class="btn btn-ghost" id="bmX" type="button">' + tr('Close') + '</button></div>');
  function draw(){
    var mm = dlMem(), rows = [], sec = function(h){ rows.push('<div style="font-weight:700;margin:10px 0 4px;">' + esc(tr(h)) + '</div>'); }, row = function(key, txt){ rows.push('<div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;"><div style="flex:1;font-size:13.5px;">' + esc(txt) + '</div><button class="btn btn-ghost" type="button" data-bmrm="' + esc(key) + '" aria-label="' + esc(tr('Forget this')) + '">&#10005;</button></div>'); };
    if(mm.facts.length){ sec('Things you told me'); mm.facts.forEach(function(f, i){ row('f:' + i, f.t); }); }
    var ak = Object.keys(mm.alias); if(ak.length){ sec('Nicknames'); ak.forEach(function(k){ row('a:' + k, k + ' means ' + mm.alias[k]); }); }
    var mk = Object.keys(mm.macros || {}); if(mk.length){ sec('Routines'); mk.forEach(function(k){ row('m:' + k, k + ': ' + mm.macros[k].join(', then ')); }); }
    var bk = Object.keys(mm.bdays || {}); if(bk.length){ sec('Birthdays'); bk.forEach(function(id){ var c = (State.customers || []).filter(function(x){ return x.id === id; })[0]; row('b:' + id, (c ? c.name : tr('Customer')) + ' ' + dbNice(mm.bdays[id])); }); }
    ov.querySelector('#bmBody').innerHTML = rows.length ? rows.join('') : '<div style="font-size:13.5px;">' + esc(tr('I have not learned anything yet. Tell me: remember that we close at 5 on Saturdays.')) + '</div>';
  }
  draw();
  ov.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-bmrm]') : null; if(!b) return;
    var key = b.getAttribute('data-bmrm'), kind = key.slice(0, 1), id = key.slice(2), mm = dlMem();
    if(kind === 'f') mm.facts.splice(+id, 1); else if(kind === 'a') delete mm.alias[id]; else if(kind === 'm') delete mm.macros[id]; else if(kind === 'b' && mm.bdays) delete mm.bdays[id];
    dlSave(mm); draw();
  });
  ov.querySelector('#bmX').addEventListener('click', closeModal);
  return ov;
}
function docMemorySheetRequest(raw){
  var q = dlNorm(raw);
  if(!/^(?:please )?(?:open|show|manage|edit|view|see|list)(?: me)?(?: all| everything)?(?: that)?(?: (?:of )?blaze s)? (?:memory|what you have learned|what you ve learned|what you have learnt|what you know|what you remember|everything you (?:have )?learned|everything you know|what i have taught you|what i ve taught you)(?: about me| about my shop)?$/.test(q)) return null;
  return { text:'Here is everything I have learned. You can make me forget any of it.', confirmLabel:'Open it', confirm:function(){ openMemorySheet(); return 'Opened.'; } };
}

/* ---- Blaze answers questions about the shop's own books in plain words (read only) ---- */
function dqExpenses(per){ return (State.expenses || []).filter(function(e){ var d = new Date(e.createdAt).getTime(); return d >= per.a.getTime() && d < per.b.getTime(); }); }
function dqDayName(k){ try{ return new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday:'long', day:'numeric', month:'long' }); }catch(e){ return k; } }
function docBooksQuestionRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(), m;
  if(!q || q.length > 140) return null;
  var per = dgPeriod(q), stripP = function(x){ return String(x || '').replace(/\b(?:today|yesterday|this week|last week|this month|last month|this year|in the last (?:7|30) days|over the last (?:7|30) days)\b/g, '').replace(/\s+/g, ' ').trim(); };
  // how much did I spend (on rent) this month
  if((m = q.match(/^(?:how much|what) (?:did|have|do) (?:i|we) (?:spend|spent|pay|paid|expense)(?: out)?(?: on| for| to)?\s*(.*)$/)) || (m = q.match(/^(?:what (?:are|were|is|was) )?(?:my|our) (?:total )?(?:expenses|costs|spending)(?: on (.*))?$/))){
    var what = stripP(m[1]), ex = dqExpenses(per), lw = what.toLowerCase();
    if(lw && !/^(?:expenses|costs|everything|anything|stuff)$/.test(lw)) ex = ex.filter(function(e){ return (String(e.category || '') + ' ' + String(e.note || '')).toLowerCase().indexOf(lw.replace(/s$/, '')) > -1 || (lw === 'power' && /electric/i.test(e.category)) || (lw === 'stock' && /stock/i.test(e.category)); });
    var tot = ex.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0);
    if(!ex.length) return { text:'I found no recorded expenses' + (what ? ' for "' + what + '"' : '') + ' in ' + per.label + '.' };
    var byc = {}; ex.forEach(function(e){ var k = e.category || 'Other'; byc[k] = (byc[k] || 0) + (Number(e.amount) || 0); });
    return { text:'You spent ' + dgMoney(tot) + (what ? ' on ' + what : '') + ' in ' + per.label + ' (' + ex.length + ' expense' + (ex.length === 1 ? '' : 's') + ').', lines:Object.keys(byc).sort(function(a, b){ return byc[b] - byc[a]; }).slice(0, 6).map(function(k){ return k + ': ' + dgMoney(byc[k]); }) };
  }
  // best / worst day
  if((m = q.match(/^(?:what|which) (?:was|is|were) (?:my|our|the) (best|worst|busiest|slowest|biggest) (?:sales? )?day(?:s)?(?: (?:in|of|for|over))?(?: (?:the )?(?:last (?:7|30) days|this week|last week|this month|last month))?$/))){
    var sl = dgSales(per.a, per.b).filter(function(s){ return !s.refundOf && s.type !== 'refund'; }), by = {};
    sl.forEach(function(s){ var k = todayKey(new Date(s.createdAt)); by[k] = (by[k] || 0) + (Number(s.total) || 0); });
    var ks = Object.keys(by); if(!ks.length) return { text:'There are no sales in ' + per.label + '.' };
    var low = /worst|slowest/.test(m[1]); ks.sort(function(a, b){ return low ? by[a] - by[b] : by[b] - by[a]; });
    return { text:'Your ' + (low ? 'slowest' : 'best') + ' day in ' + per.label + ' was ' + dqDayName(ks[0]) + ' with ' + dgMoney(by[ks[0]]) + '.', lines:ks.slice(1, 4).map(function(k){ return dqDayName(k) + ': ' + dgMoney(by[k]); }) };
  }
  // average sale, number of sales
  if(/^(?:what (?:is|was) )?(?:my|our|the) average (?:sale|basket|sale value|sales? amount|customer spend)(?: .*)?$/.test(q) || /^how much does (?:a|the average) customer spend/.test(q)){
    var sa = dgSales(per.a, per.b).filter(function(s){ return !s.refundOf && s.type !== 'refund'; });
    if(!sa.length) return { text:'There are no sales in ' + per.label + '.' };
    return { text:'Your average sale in ' + per.label + ' is ' + dgMoney(dgSum(sa) / sa.length) + ' across ' + sa.length + ' sales.' };
  }
  if((m = q.match(/^how many sales (?:did|have) (?:i|we) (?:make|made|do|done|have)(?: .*)?$/))){
    var sc = dgSales(per.a, per.b).filter(function(s){ return !s.refundOf && s.type !== 'refund'; });
    return { text:'You made ' + sc.length + ' sale' + (sc.length === 1 ? '' : 's') + ' in ' + per.label + ', worth ' + dgMoney(dgSum(dgSales(per.a, per.b))) + (dgSales(per.a, per.b).length > sc.length ? ' after refunds' : '') + '.' };
  }
  // how much did I sell / make from a product
  if((m = q.match(/^how (?:much|many) (?:did|have) (?:i|we) (?:sell|sold|make|made|earn|earned|get|got)(?: from| on| of| in)?\s+(.+)$/))){
    var pn = stripP(m[1]).replace(/^(?:the|any)\s+/, ''); if(!pn || /^(?:sales|money|profit|revenue|total)$/.test(pn)) return null;
    var tp = dgTop(dgSales(per.a, per.b)), nm = pn.replace(/s$/, ''), hit = tp.filter(function(r){ return String(r.name).toLowerCase().indexOf(nm) > -1; });
    if(!hit.length) return { text:'I found no sales of "' + pn + '" in ' + per.label + '. Check the product name in Stock.' };
    var rev = hit.reduce(function(a, r){ return a + r.rev; }, 0), qt = hit.reduce(function(a, r){ return a + r.qty; }, 0);
    return { text:'In ' + per.label + ' you sold ' + qt + ' of "' + pn + '" for ' + dgMoney(rev) + '.', lines:hit.length > 1 ? hit.slice(0, 5).map(function(r){ return r.name + ': ' + r.qty + ' for ' + dgMoney(r.rev); }) : undefined };
  }
  // how much does a customer owe
  if((m = q.match(/^how much (?:does|do) (.{2,40}?) owe(?: us| me)?$/)) && !/^(?:customers|people|everyone|everybody|they)$/.test(m[1])){
    var cn = m[1].replace(/^(?:mr|mrs|ms|miss)\.?\s+/, ''), cs = (State.customers || []).filter(function(c){ return String(c.name || '').toLowerCase().indexOf(cn) > -1; });
    if(!cs.length) return { text:'I could not find a customer called "' + m[1] + '".' };
    if(cs.length > 1) return { text:'More than one customer matches "' + m[1] + '":', lines:cs.slice(0, 6).map(function(c){ return c.name + ': ' + dgMoney(c.balance || 0); }) };
    var b = Number(cs[0].balance) || 0; return { text: b > 0 ? cs[0].name + ' owes you ' + dgMoney(b) + '.' : cs[0].name + ' owes you nothing.' };
  }
  return null;
}
/* ---- Blaze can say the end of day summary out loud when the till is closed ---- */
function eodSpeakOn(){ try{ return localStorage.getItem('pesa_eod_speak_v1') === '1'; }catch(e){ return false; } }
function docEodSpeakRequest(raw){
  var q = dmQ(raw);
  if(/^(?:please\s+)?(?:(?:speak|read|say|tell me)(?: out)?(?: me)?(?: my| the)? (?:end of (?:the )?day|closing summary|day summary|takings)(?: out loud| aloud)? (?:when|after|as soon as) i (?:close|cash up)(?: the| my)? till|(?:turn on|switch on|start|enable) (?:the )?(?:spoken|spoken end of day|end of day voice)(?: end of day)?|(?:read|say|speak) the day to me when i close up)$/.test(q)){
    try{ localStorage.setItem('pesa_eod_speak_v1', '1'); }catch(e){} return { text:'Okay. When you close the till I will say how the day went out loud. Say "stop speaking the end of day" to turn this off.' };
  }
  if(/^(?:please\s+)?(?:(?:stop|do not|don't|dont|no more) (?:speaking|reading|saying)(?: out)?(?: the| my)? (?:end of (?:the )?day|closing summary|day summary)(?: out loud)?(?: when i close(?: the| my)? till)?|turn off (?:the )?(?:spoken|spoken end of day|end of day voice)(?: end of day)?)$/.test(q)){
    try{ localStorage.removeItem('pesa_eod_speak_v1'); }catch(e){} return { text:'Okay. I will not speak the end of day when you close the till.' };
  }
  return null;
}
/** called when a till has just been closed (see openCloseTillSheet) */
function blazeTillClosed(variance){
  if(!eodSpeakOn()) return;
  setTimeout(function(){
    var r = null; try{ r = docEndDayRequest('end of day'); }catch(e){}
    if(!r) return;
    var v = Number(variance) || 0, vs = Math.abs(v) < 0.01 ? 'The till balanced.' : (v < 0 ? 'The till is short by ' + dgMoney(Math.abs(v)) + '.' : 'The till is over by ' + dgMoney(v) + '.');
    var spoken = [r.text].concat((r.lines || []).slice(0, 5)).concat([vs]).join('. ').replace(/\s+/g, ' ');
    try{ if(typeof agSpeak === 'function') agSpeak(spoken); }catch(e){}
  }, 1500);
}

/** Blaze reading answers out loud is optional: "turn on Blaze voice", "turn off reading answers aloud", "be quiet" (same switch as the Blaze panel) */
function docVoiceSwitchRequest(raw){
  var q = dmQ(raw), on = /^(?:please\s+)?(?:turn on|switch on|enable|start|allow)(?: blaze'?s?)?(?: (?:voice|talking|speaking|reading answers aloud|reading aloud|read answers aloud|read aloud|speak answers|spoken answers|speech))$|^(?:please\s+)?(?:speak|talk|read) (?:to me|out loud|aloud) from now on$/.test(q),
      off = /^(?:please\s+)?(?:turn off|switch off|disable|stop|no more|mute)(?: blaze'?s?)?(?: (?:voice|talking|speaking|reading answers aloud|reading aloud|read answers aloud|read aloud|speak answers|spoken answers|speech))?$|^(?:please\s+)?(?:be quiet|shut up|stop talking|stop speaking|stop reading|quiet please|silence)$/.test(q);
  if(!on && !off) return null;
  if(off && /^(?:stop|no more|mute)$/.test(q)) return null;
  try{ if(typeof aiSave === 'function') aiSave({ speak:!!on }); }catch(e){}
  if(off){ try{ if(typeof agSpeakStop === 'function') agSpeakStop(); }catch(e){} return { text:'Okay. I will stay quiet and only write my answers. Say "turn on Blaze voice" or use the Read answers aloud switch in the Blaze panel to hear me again.' }; }
  try{ if(typeof agSpeak === 'function') agSpeak('I will read my answers out loud.'); }catch(e){}
  return { text:'Okay. I will read my answers out loud. Say "turn off Blaze voice" to switch it off.' };
}

function docPlanOpenRequest(raw){
  var q = dmQ(raw);
  if(/^(?:please\s+)?(?:speak|read|say|tell me|give me)(?: me)? (?:my |the )?(?:plan|plan for the day|day plan)(?: (?:when|as soon as|after) i (?:open|start|sign in|log in|come in)(?: pesa| the app)?)?$/.test(q) && /when|as soon|after/.test(q)) return { text:'Each day, a few seconds after you sign in, I will say your plan out loud. Your phone may block speech until you have tapped the screen once. Turn on?', confirmLabel:'Turn on', confirm:function(){ try{ localStorage.setItem('pesa_plan_open_v1', '1'); localStorage.removeItem('pesa_plan_open_day'); }catch(e){} return 'Done. Say: stop speaking my plan to turn it off.'; } };
  if(/^(?:please\s+)?(?:stop|do not|don't|dont|no more|turn off) (?:speaking|reading|saying)?\s*(?:my |the )?(?:plan|day plan)(?: (?:when|as soon as) i (?:open|sign in)(?: pesa)?)?$/.test(q) || /^turn off (?:the )?spoken plan$/.test(q)){ try{ localStorage.removeItem('pesa_plan_open_v1'); }catch(e){} return { text:'Okay. I will not speak the plan when you open Pesa. You can still ask: plan my day.' }; }
  return null;
}

function docActionRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(), m, c, p;
  if(!q || /^(how|where|what|why|when|who|can i|could|explain|is|are|do i|does)\b/.test(q)) return null;
  var money = function(x){ return fmtMoney(x); }, r2 = function(x){ return Math.round(x * 100) / 100; };
  // clear the cart, or finish the sale that is in it
  if(/^(clear|empty|cancel|reset)\s+(the\s+|my\s+)?(cart|sale|basket)$/.test(q)){
    if(!State.cart.length) return { text:'The cart is already empty.' };
    return { text:'Clear the cart (' + State.cart.length + ' lines)? Nothing is sold.', confirm:function(){ State.cart = []; renderCartBar(); return 'Cart cleared.'; } };
  }
  if((m = q.match(/^(?:please\s+)?(?:complete|finish|finalise|finalize|charge|checkout|check out|pay|take payment|close)(?:\s+(?:the|this|my))?(?:\s+(?:sale|cart|order|bill))?(?:\s+(?:by|with|in|using)?\s*(cash|card))?$/)) && (m[1] || /sale|cart|order|bill|checkout|check out|charge/.test(q))){
    if(!State.cart.length) return { text:'The cart is empty. Tell me what to sell first, for example: sell 2 bread and 1 milk.' };
    var meth = m[1] || (/\bcard\b/.test(q) ? 'card' : 'cash'), tot = cartTotal();
    return { text:'Complete the sale of ' + cartCount() + ' items for ' + money(tot) + ', paid by ' + meth + '?', lines:State.cart.slice(0, 6).map(function(i){ return i.qty + ' x ' + i.name; }), confirm:function(){ if(typeof agWatchOn === 'function' && agWatchOn()){ setTimeout(function(){ closeModal(); agWatchRun([{ say:'Opening the cart', run:function(){ if(State.tab !== 'sell') setTab('sell'); }, wait:600 }, { say:'Opening the cart', find:function(){ return document.getElementById('openCartBtn'); }, click:true, wait:600 }, { say:'Tapping Charge', find:function(){ return document.getElementById('chargeBtn'); }, click:true, wait:600 }, { say:'Choosing ' + meth, find:function(){ return document.querySelector('[data-pm="' + meth + '"]'); }, click:true, wait:500 }, { say:'Confirming the sale', find:function(){ return document.getElementById('confirmChargeBtn'); }, click:true, wait:900 }]); }, 100); return 'Watch the screen.'; } setTimeout(function(){ finalizeSale(meth, null); }, 250); return 'Recording the sale.'; } };
  }
  // sell several named products: "sell 2 bread and 3 milk by card"
  if((m = q.match(/^(?:please\s+)?(?:sell|ring up|add to (?:the )?cart)\s+(.+)$/)) && !/^(?:all|every)\b/.test(m[1]) && !/^\d+\s+(?:different\s+|random\s+)?(?:demo\s+|test\s+|real\s+)?(?:products?|items|things)\b/.test(m[1])){
    var sellCust = null, m1 = m[1], fcu = docFindCustomerIn(m1);
    if(fcu){ sellCust = fcu.c; m1 = (fcu.before.replace(/\b(?:on account|on credit|to|for|customer)\s*$/i, '') + ' ' + fcu.after).replace(/\s+/g, ' ').trim(); }
    m1 = m1.replace(/\b(?:on account|on credit|to account)\b/g, 'credit').replace(/((?:\bx|×|\*)\s*\d+)\s+(?=[a-z])/gi, '$1, ');
    var pay = (m1.match(/\b(?:(?:by|with|in|for)\s+)?(cash|card|credit)\s*$/) || m1.match(/\b(?:by|with|in|for)\s+(cash|card|credit)\b/) || [])[1], body = m1.replace(/\b(?:(?:by|with|in|for)\s+)?(?:cash|card|credit)\s*$/, '').replace(/\b(?:by|with|in|for)\s+(?:cash|card|credit)\b/, '').replace(/\b(?:and\s+)?(?:then\s+)?(?:charge|complete|checkout|check out)\b.*$/, '').trim();
    var parts = body.split(/\s*(?:,|\band\b|&)\s*/).filter(Boolean), lines = [], miss = [], total = 0;
    parts.forEach(function(s){ var mm = s.match(/^(\d+)\s*(?:x|of)?\s*(.+)$/), qty = mm ? +mm[1] : 1, nm = mm ? mm[2] : s; if(!mm){ var mt = s.match(/^(.*?[a-z].*?)\s*(?:x|×|\*|:)\s*(\d+)$/); if(mt){ nm = mt[1].trim(); qty = +mt[2]; } } var pr = docPick(nm); if(!pr){ miss.push(docPick.many ? nm + ': which one? ' + docPick.many.join(', ') : nm); return; } lines.push({ p:pr, qty:qty }); total += qty * (Number(pr.sellPrice) || 0); });
    if(!lines.length) return { text:'I could not find those products. Check the names in Stock.', lines:miss };
    var payNow = !!pay || /\b(charge|complete|checkout|check out)\b/.test(m[1]) || !!sellCust;
    if(pay === 'credit' && !sellCust) return { text:'Which customer is this sale on account for? For example: sell 2 bread to Maria on account.' };
    return { text:(payNow ? 'Sell and charge ' : 'Put in the cart ') + lines.map(function(x){ return x.qty + ' x ' + x.p.name; }).join(', ') + ' for ' + money(total) + (payNow ? ' paid by ' + (pay || 'cash') + (sellCust ? ', sale to ' + sellCust.name : '') : '') + '?' + (miss.length ? ' I could not find: ' + miss.join(', ') + '.' : ''), confirm:function(){
      if(!sellCust && typeof agWatchOn === 'function' && agWatchOn()){ setTimeout(function(){ closeModal(); agWatchRun(agSellSteps(lines, payNow ? (pay || 'cash') : null)); }, 100); return 'Watch the screen.'; }
      lines.forEach(function(x){ for(var k = 0; k < x.qty; k++) addToCart(x.p.id); });
      if(payNow) setTimeout(function(){ finalizeSale(pay || 'cash', sellCust || null); }, 250);
      return payNow ? 'Recording the sale.' : 'Added to the cart. Say complete the sale when ready.';
    } };
  }
  // add a customer
  if((m = q.match(/^(?:add|create|new|register)\s+(?:a\s+|new\s+)?customer\s+(.+?)(?:\s+(?:phone|number|cell|tel|on|at)?\s*(\+?[\d][\d ]{6,14}))?$/))){
    var nm = raw.trim().replace(/^(?:add|create|new|register)\s+(?:a\s+|new\s+)?customer\s+/i, '').replace(/\s*(?:phone|number|cell|tel|on|at)?\s*\+?[\d][\d ]{6,14}\s*$/i, '').trim(), ph = m[2] ? m[2].replace(/\s+/g, '') : '';
    if(!nm) return { text:'What is the customer called? For example: add customer Maria Shikongo 0812345678.' };
    if((State.customers || []).some(function(x){ return String(x.name || '').toLowerCase() === nm.toLowerCase(); })) return { text:nm + ' is already a customer.' };
    return { text:'Add customer ' + nm + (ph ? ' (' + ph + ')' : '') + '?', confirm:function(){ refs.customers.doc().set({ name:nm, phone:ph, email:'', address:'', idNumber:'', notes:'', creditLimit:0, balance:0, createdAt:new Date().toISOString() }); try{ logAudit('create', 'customer', null, 'Pesa AI Assistant added customer ' + nm); }catch(e){} return nm + ' added.'; } };
  }
  // a customer paid something off their account
  if((m = q.match(/^(?:(?:record|receive|add|log)\s+(?:a\s+)?payment\s+(?:of\s+)?n?\$?\s*(\d+(?:[.,]\d+)?)\s+(?:from|by|for)\s+(.+)|(?:received|got|take|took)\s+n?\$?\s*(\d+(?:[.,]\d+)?)\s+from\s+(.+)|(.+?)\s+(?:paid|pays|settled)\s+(?:me\s+)?n?\$?\s*(\d+(?:[.,]\d+)?)(?:\s+.*)?)$/))){
    var amt = parseFloat(String(m[1] || m[3] || m[6]).replace(',', '.')), who = m[2] || m[4] || m[5]; c = docFindCustomer(who);
    if(!c) return /paid|pays|settled/.test(q) && !m[2] && !m[4] ? null : { text:'I could not find a customer called ' + who + '. Add them first: add customer ' + who + '.' };
    if(!(amt > 0)) return null;
    return { text:'Record a payment of ' + money(amt) + ' from ' + c.name + '? They owe ' + money(c.balance || 0) + ' now' + (r2((c.balance || 0) - amt) < 0 ? '. That is ' + money(r2(amt - (c.balance || 0))) + ' more than they owe, so check the amount first.' : ' and would owe ' + money(r2((c.balance || 0) - amt)) + '.'), confirm:function(){
      var nb = r2((c.balance || 0) - amt); refs.customers.doc(c.id).update({ balance:nb, lastPaymentAt:new Date().toISOString() });
      refs.customers.doc(c.id).collection('ledger').add({ type:'payment', amount:amt, note:'Recorded by the assistant', createdAt:new Date().toISOString(), balanceAfter:nb });
      try{ logAudit('create', 'payment', c.id, 'Pesa AI Assistant recorded ' + money(amt) + ' from ' + c.name); }catch(e){} return 'Payment recorded. ' + c.name + ' now owes ' + money(nb) + '.';
    } };
  }
  // change many prices at once, and undo it
  if(/^undo\s+(the\s+)?(last\s+)?price\s+(change|increase|update)s?$/.test(q)){
    if(!_docPriceUndo || !_docPriceUndo.length) return { text:'There is no price change to undo from this session.' };
    var u = _docPriceUndo; return { text:'Put ' + u.length + ' prices back to what they were?', confirm:function(){ u.forEach(function(x){ refs.products.doc(x.id).update({ sellPrice:x.old }); }); _docPriceUndo = null; return u.length + ' prices put back.'; } };
  }
  if((m = q.match(/^(?:please\s+)?(increase|raise|put up|lower|reduce|decrease|drop|cut)\s+(?:all\s+)?(?:the\s+)?(?:prices?|selling prices?)(?:\s+(?:of|for|in)\s+(?:all\s+)?(?:products?\s+)?(?:the\s+)?(.+?))?\s+by\s+(\d+(?:[.,]\d+)?)\s*(%|percent)?$/))){
    var pct = parseFloat(m[3].replace(',', '.')), up = /increase|raise|put up/.test(m[1]), cat = (m[2] || '').replace(/^(?:the\s+|category\s+|products?\s+)/, '').replace(/\s+(?:category|products?)$/, '').trim();
    if(!(pct > 0) || pct > 100) return { text:'Give a percentage between 1 and 100, for example: increase all prices by 10%.' };
    var list = (State.products || []).filter(function(x){ return x.sellPrice > 0 && !x.demo && (!cat || cat === 'all' || cat === 'products' || String(x.category || '').toLowerCase().indexOf(cat) > -1 || String(x.name || '').toLowerCase().indexOf(cat) > -1); });
    if(!list.length) return { text:'I found no products' + (cat ? ' matching "' + cat + '"' : '') + ' with a selling price.' };
    var f = 1 + (up ? 1 : -1) * pct / 100, ex = list[0];
    return { text:(up ? 'Raise' : 'Lower') + ' the selling price of ' + list.length + ' products by ' + pct + '%? For example ' + ex.name + ' goes from ' + money(ex.sellPrice) + ' to ' + money(r2(ex.sellPrice * f)) + '. You can say undo the price change afterwards.', confirm:function(){
      _docPriceUndo = list.map(function(x){ return { id:x.id, old:x.sellPrice }; });
      list.forEach(function(x){ refs.products.doc(x.id).update({ sellPrice:r2(x.sellPrice * f), updatedAt:new Date().toISOString() }); });
      try{ logAudit('update', 'product', 'prices', 'Pesa AI Assistant ' + (up ? 'raised' : 'lowered') + ' ' + list.length + ' prices by ' + pct + '%'); }catch(e){}
      return list.length + ' prices ' + (up ? 'raised' : 'lowered') + ' by ' + pct + '%. Say undo the price change to put them back.';
    } };
  }
  // stock came in: "add 10 bread to stock", "received 20 milk", "restock bread 12"
  if((m = q.match(/^(?:please\s+)?(?:add|received|receive|got|restock|stock up|bought|delivery of|increase stock of)\s+(\d+)\s+(?:units?\s+of\s+|x\s*|of\s+)?(.+?)(?:\s+(?:to|in|into|on)\s+(?:my\s+|the\s+)?stock)?$/) || (m = q.match(/^(?:please\s+)?(?:restock|stock up)\s+(.+?)\s+(?:with\s+|by\s+|x\s*)?(\d+)$/)) && (m = [m[0], m[2], m[1]])) && (p = docPick(m[2]))){
    var addN = +m[1]; if(!(addN > 0)) return null;
    var before = Number(p.stockQty) || 0;
    return { text:'Add ' + addN + ' x ' + p.name + ' to your stock? It goes from ' + before + ' to ' + (before + addN) + '.', confirm:function(){
      refs.products.doc(p.id).update({ stockQty:before + addN, updatedAt:new Date().toISOString() });
      try{ logAudit('update', 'product', p.id, 'Pesa AI Assistant added ' + addN + ' to stock of ' + p.name + ' (' + before + ' to ' + (before + addN) + ') at the owner request'); }catch(e){}
      return p.name + ' now has ' + (before + addN) + ' in stock.';
    } };
  }
  // one price: "change price of bread to 25", "set bread price 30"
  if((m = q.match(/^(?:please\s+)?(?:change|set|update|make|put)\s+(?:the\s+)?(?:selling\s+)?price\s+(?:of|for)\s+(.+?)\s+(?:to|at|=|as)\s*n?\$?\s*(\d+(?:[.,]\d+)?)$/) || q.match(/^(?:please\s+)?(?:set|change|update)\s+(.+?)\s+(?:selling\s+)?price\s+(?:to\s+|at\s+)?n?\$?\s*(\d+(?:[.,]\d+)?)$/)) && (p = docPick(m[1]))){
    var newP = parseFloat(m[2].replace(',', '.')); if(!(newP >= 0)) return null;
    return { text:'Change the selling price of ' + p.name + ' from ' + money(p.sellPrice || 0) + ' to ' + money(newP) + '?', confirm:function(){
      _docPriceUndo = [{ id:p.id, old:p.sellPrice }];
      refs.products.doc(p.id).update({ sellPrice:newP, updatedAt:new Date().toISOString() });
      try{ logAudit('update', 'product', p.id, 'Pesa AI Assistant changed the price of ' + p.name + ' from ' + money(p.sellPrice || 0) + ' to ' + money(newP) + ' at the owner request'); }catch(e){}
      return p.name + ' now sells for ' + money(newP) + '. Say undo the price change to put it back.';
    } };
  }
  // write off stock that spoiled, was stolen or broken
  if((m = q.match(/^(?:write off|write-off|wastage|waste|dump|throw away|log (?:a )?loss of)\s+(\d+)\s+(?:units?\s+of\s+|of\s+)?(.+?)(?:\s+(?:as|because|due to|for)\s+(.+))?$/)) && (p = agentFindProduct(m[2]))){
    var qty = +m[1], why = m[3] || '', reason = /theft|stol|steal/.test(why) ? 'theft' : /damag|broke|break|spill/.test(why) ? 'damage' : /expire|spoil|rot|off|stale|old|date/.test(why) ? 'spoilage' : 'other';
    if(!(qty > 0)) return null;
    if(p.stockQty != null && qty > p.stockQty) return { text:'You only have ' + p.stockQty + ' of ' + p.name + ' in stock, so I cannot write off ' + qty + '.' };
    return { text:'Write off ' + qty + ' x ' + p.name + ' as ' + reason + '? That takes them off your stock (cost ' + money(r2(qty * (Number(p.costPrice) || 0))) + ').', confirm:function(){
      var nq = Math.max(0, (p.stockQty || 0) - qty); refs.products.doc(p.id).update({ stockQty:nq }); checkLowStockAlerts([{ product:p, newQty:nq }]);
      refs.wastage.doc().set({ productId:p.id, productName:p.name, qty:qty, reason:reason, notes:why, unitCost:Number(p.costPrice) || 0, recordedBy:State.session ? State.session.name : '', createdAt:new Date().toISOString() }).then(function(ref){ try{ logAudit('create', 'wastage', ref && ref.id, qty + ' x ' + p.name + ' (' + reason + ')'); }catch(e){} });
      return 'Written off. ' + p.name + ' now has ' + nq + ' in stock.';
    } };
  }
  return null;
}
/** switch language and dark or light mode by command; the choice is kept on this device */
(function(){ try{ var th = localStorage.getItem('pesa_theme'); if(th === 'dark' || th === 'light') document.documentElement.setAttribute('data-theme', th); }catch(e){} })();
function docLookRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/^please\s+|\s+please$/g, '').replace(/\s+/g, ' ').trim(), m;
  if((m = q.match(/^(?:switch|change|set|turn|go|make it|use)(?:\s+(?:the\s+)?(?:app|screen|it))?(?:\s+(?:to|on))?\s+(dark|light|night|day)(?:\s+(?:mode|theme))?$/)) || (m = q.match(/^(dark|light|night|day) (?:mode|theme)(?: on)?$/)) || (m = q.match(/^(?:turn on|enable)\s+(dark|light|night|day) (?:mode|theme)$/))){
    var th = /dark|night/.test(m[1]) ? 'dark' : 'light';
    return { text:'Switch the app to ' + th + ' mode?', confirm:function(){ try{ document.documentElement.setAttribute('data-theme', th); localStorage.setItem('pesa_theme', th); }catch(e){} return 'Done, the app is in ' + th + ' mode on this device.'; } };
  }
  if((m = q.match(/^(?:switch|change|set|speak|use|go|translate)(?:\s+(?:the\s+)?(?:app|language|screen|it))?(?:\s+(?:language|to|into))*\s+(english|afrikaans|german|deutsch)(?:\s+language)?$/)) || (m = q.match(/^(english|afrikaans|german|deutsch) (?:language|please)$/))){
    var code = /afri/.test(m[1]) ? 'af' : /ger|deut/.test(m[1]) ? 'de' : 'en', nm = { en:'English', af:'Afrikaans', de:'German' }[code];
    if(currentLangCode() === code) return { text:'The app is already in ' + nm + '.' };
    return { text:'Change the app language to ' + nm + '?', confirm:function(){ State.settings = Object.assign({}, State.settings, { language:code }); refs.settings.set(State.settings); try{ render(); i18nRefresh(); }catch(e){} return 'Language is now ' + nm + '.'; } };
  }
  return null;
}
/** more everyday questions and one customer message: best sellers, out of stock, expiring soon, WhatsApp or SMS a customer about what they owe */
function docMoreRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(), m, money = function(x){ return fmtMoney(x); };
  if(!q || /^(how do|how to|how can|where)\b/.test(q)) return null;
  // best sellers
  if((m = q.match(/^(?:what(?:'s| is| are)?\s+(?:my\s+|the\s+)?)?(?:(?:best|top)[\s-]*sell(?:ing|ers?)(?:\s+(?:products?|items?))?|(?:top|best)\s+(\d+)\s+(?:selling\s+)?(?:products?|items?)|most\s+sold(?:\s+(?:products?|items?))?|what sells (?:the )?(?:best|most))(?:\s+(today|this week|this month|last 30 days|this year))?$/)) || (m = q.match(/^(?:show\s+|list\s+)?(?:my\s+)?(?:best|top)\s+(?:selling\s+)?(?:products?|items?)(?:\s+(today|this week|this month|this year))?$/))){
    var per = m[2] || m[1] && isNaN(m[1]) ? (m[2] || m[1]) : '', nTop = Math.min(15, +(m[1] && !isNaN(m[1]) ? m[1] : 5) || 5), days = /today/.test(per) ? 1 : /week/.test(per) ? 7 : /year/.test(per) ? 365 : 30, cut = new Date(); cut.setHours(0, 0, 0, 0); cut.setDate(cut.getDate() - (days - 1));
    var tally = {};
    (State.sales || []).forEach(function(sl){ var d = sl.createdAt ? new Date(sl.createdAt) : null; if(!d || d < cut || sl.voided || sl.refunded === true) return; (sl.items || []).forEach(function(it){ if(isPriceOff(it)) return; var k = it.productId || it.name; if(!tally[k]) tally[k] = { name:it.name, qty:0, total:0 }; tally[k].qty += Number(it.qty) || 0; tally[k].total += Number(it.lineTotal) || (Number(it.qty) || 0) * (Number(it.unitPrice) || 0); }); });
    var rows = Object.keys(tally).map(function(k){ return tally[k]; }).sort(function(a, b){ return b.qty - a.qty; }).slice(0, nTop);
    var label = days === 1 ? 'today' : days === 7 ? 'in the last 7 days' : days === 365 ? 'this year' : 'in the last 30 days';
    if(!rows.length) return { text:'I found no sales ' + label + ', so there are no best sellers to show yet.' };
    return { text:'Your best sellers ' + label + ' by number sold:', lines:rows.map(function(r, i){ return (i + 1) + '. ' + r.name + ': ' + r.qty + ' sold, ' + money(r.total); }) };
  }
  // out of stock
  if(/^(?:(?:which|what)\s+(?:products?|items?)\s+(?:are|is)\s+(?:out of stock|finished|sold out|at zero)|(?:show|list|what(?:'s| is))\s+(?:me\s+)?(?:everything\s+|all\s+|the\s+)?(?:that(?:'s| is)\s+)?out of stock|what(?:'s| is)\s+finished|out of stock(?:\s+(?:products?|items?|list))?)$/.test(q)){
    var out = (State.products || []).filter(function(p){ return p.stockQty != null && Number(p.stockQty) <= 0 && !p.demo; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
    if(!out.length) return { text:'Nothing is out of stock.' };
    return { text:out.length + ' product' + (out.length === 1 ? ' is' : 's are') + ' out of stock:', lines:out.slice(0, 15).map(function(p){ return p.name; }).concat(out.length > 15 ? ['and ' + (out.length - 15) + ' more. Open Stock to see them all.'] : []) };
  }
  // expiring soon
  if((m = q.match(/^(?:what(?:'s| is| are)?\s+|which\s+(?:products?|items?)\s+(?:are\s+)?|show\s+(?:me\s+)?|list\s+)?(?:products?\s+|items?\s+|stock\s+)?(?:expiring|expires|about to expire|going off|expired)(?:\s+(?:soon|this week|this month|in (\d+) days?|within (\d+) days?))?$/))){
    var span = m[1] || m[2] ? +(m[1] || m[2]) : /week/.test(q) ? 7 : /month/.test(q) ? 30 : 30, now = new Date(), lim = new Date(); lim.setDate(lim.getDate() + span);
    var key = function(d){ return todayKey(d); }, exp = (State.products || []).filter(function(p){ return p.expiryDate && (Number(p.stockQty) || 0) > 0 && String(p.expiryDate) <= key(lim); }).sort(function(a, b){ return String(a.expiryDate).localeCompare(String(b.expiryDate)); });
    if(!exp.length) return { text:'Nothing in stock expires in the next ' + span + ' days.' };
    return { text:exp.length + ' product' + (exp.length === 1 ? '' : 's') + ' expire within ' + span + ' days or already have:', lines:exp.slice(0, 15).map(function(p){ return p.name + ': ' + fmtDateNice(p.expiryDate) + (String(p.expiryDate) < key(now) ? ' (expired)' : '') + ', ' + p.stockQty + ' in stock'; }) };
  }
  // one customer, about what they owe: opens WhatsApp for the owner to send
  if((m = q.match(/^(?:please\s+)?(?:send|write|message|whatsapp|text|remind|chase)\s+(?:a\s+)?(?:(?:whatsapp|sms|text|message|reminder)\s+)?(?:to\s+)?(.+?)\s+(?:about|for|regarding|on)\s+(?:the\s+|their\s+|his\s+|her\s+|my\s+)?(?:payment|money|balance|account|what (?:he|she|they) owes?|debt|owing)$/)) || (m = q.match(/^(?:please\s+)?remind\s+(.+?)\s+to\s+pay$/))){
    var cf = docFindCustomerIn(m[1]); if(!cf) return null;
    var c = cf.c; if(!(Number(c.balance) > 0)) return { text:c.name + ' does not owe you anything, so I did not write a message.' };
    if(!c.phone) return { text:c.name + ' has no phone number saved. Add one in Credit, then ask me again.' };
    var msg = 'Hello ' + String(c.name).split(/\s+/)[0] + ', this is ' + btShop() + '. A friendly reminder that your account has an outstanding balance of ' + money(c.balance) + '. Please settle it when you can. If you have already paid, thank you and please ignore this message.';
    return { text:'Open a WhatsApp reminder to ' + c.name + ' about ' + money(c.balance) + '? You read it and tap send yourself.', lines:[msg], confirmLabel:'Open WhatsApp', confirm:function(){ try{ window.open(buildWhatsAppUrl(c.phone, msg), '_blank', 'noopener'); }catch(e){} return 'WhatsApp is open. Nothing is sent until you tap send there.'; } };
  }
  return null;
}
/* "sell 20 products": picks that many products that are in stock, puts one of each in the cart and records the sale (cash, or card if you say card) */
function docSellManyRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').trim();
  var m = q.match(/^(?:please\s+)?(?:sell|ring up|checkout|make a sale of|do a sale of|record a sale of)\s+(\d{1,3})\s+(?:different\s+|random\s+)?(?:demo\s+|test\s+|real\s+)?(?:products?|items|things)\b(.*)$/);
  if(!m) return null;
  var n = Math.max(1, +m[1]), rest = m[2] || '', method = /\bcard\b/.test(rest) ? 'card' : 'cash', onlyDemo = /\b(demo|test)\b/.test(q), onlyReal = /\breal\b/.test(q);
  var cashier = false; try{ cashier = isCashier(); }catch(e){}
  if(cashier && !State.till.current) return { text:'Your till is closed. Open it on the Till page first, then ask me again.' };
  if(State.cart.length) return { text:'Your cart already has items in it. Sell or clear the cart first, then ask me again.' };
  var all = (State.products || []).filter(function(p){ return p && p.sellPrice > 0 && (p.stockQty == null || p.stockQty >= 1); });
  var demo = all.filter(function(p){ return p.demo === true; }), real = all.filter(function(p){ return p.demo !== true; });
  var pool = onlyReal ? real : (onlyDemo || demo.length ? demo : real);
  if(onlyDemo && !demo.length) return { text:'There is no demo stock yet. Say: add 100 demo products, then ask me again.' };
  if(!pool.length) return { text:'I found no products that are in stock and have a selling price.' };
  var pick = pool.slice().sort(function(){ return Math.random() - 0.5; }).slice(0, n), total = 0;
  pick.forEach(function(p){ total += Number(p.sellPrice) || 0; });
  var usedDemo = pick.every(function(p){ return p.demo === true; });
  return { text:'Sell ' + pick.length + ' ' + (usedDemo ? 'demo ' : '') + 'products, one of each, for ' + fmtMoney(total) + ' paid by ' + method + '? This records a real sale and takes them off your stock.' + (pick.length < n ? ' Only ' + pick.length + ' are in stock.' : ''), lines:pick.slice(0, 6).map(function(p){ return p.name + ': ' + fmtMoney(p.sellPrice); }).concat(pick.length > 6 ? ['and ' + (pick.length - 6) + ' more'] : []), confirm:function(){
    if(State.cart.length) return 'Your cart already has items. Nothing was sold.';
    if(typeof agWatchOn === 'function' && agWatchOn()){ setTimeout(function(){ closeModal(); agWatchRun(agSellSteps(pick.map(function(p){ return { p:p, qty:1 }; }), method)); }, 100); return 'Watch the screen.'; }
    pick.forEach(function(p){ addToCart(p.id); });
    var left = State.cart.length; if(!left) return 'Nothing could be added to the cart. Nothing was sold.';
    setTimeout(function(){ finalizeSale(method, null); }, 250);
    return 'Selling ' + left + ' products by ' + method + '.';
  } };
}
/* demo stock for testing: "add 100 demo products", "generate test stock", "remove the demo stock" */
function docDemoStockRequest(raw){
  var q = String(raw || '').toLowerCase().replace(/[?!.]+$/, '').trim();
  if(!/\b(demo|dummy|sample|test|fake)\b/.test(q) || !/\b(stock|products?|items|inventory)\b/.test(q)) return null;
  if(/^(how|where|what|why|can i|explain|is|are)\b/.test(q)) return null;
  var have = (typeof shopDemoItems === 'function') ? shopDemoItems().length : 0;
  if(/\b(remove|delete|clear|clean|wipe|erase|get rid of)\b/.test(q)){
    if(!have) return { text:'There is no demo stock to remove.' };
    return { text:'Removing ' + have + ' demo products needs a manager or owner password and a reason. Open the approval?', open:true, run:function(){ shopDemoRemove(); } };
  }
  if(!/\b(add|generate|make|create|load|put|import|fill|give me|need|want|build|populate)\b/.test(q)) return null;
  var m = q.match(/\b(\d{1,3})\b/), n = m ? Math.max(1, Math.min(500, +m[1])) : 100;
  return { text:'Add ' + n + ' demo products to your stock? They are named (demo), have prices, stock levels (some low, some at zero) and barcodes starting with 999, and you can remove them in one go. Your real stock is not touched.' + (have ? ' ' + have + ' demo products are already there and are kept.' : ''), confirm:function(){
    return shopDemoAdd(n).then(function(k){ return k ? k + ' demo products added. Open Products to see them. To remove them say: remove the demo stock.' : 'Those demo products are already in your stock.'; });
  } };
}
function openLetterSheet(title, text, ask, instr, autorun){
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(title) + '</h2></div>' +
    '<div class="field"><label>' + tr('Letter') + '</label><textarea id="dlText" rows="14" style="width:100%;">' + esc(text) + '</textarea></div>' +
    '<div id="dlNote" style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + esc(tr('Read it before you send it.')) + '</div>' +
    '<div class="actions"><button class="btn btn-primary" id="dlPdf" type="button">' + tr('Download') + '</button><button class="btn btn-ghost" id="dlPr" type="button">' + tr('Print') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost" id="dlCopy" type="button">' + tr('Copy') + '</button><button class="btn btn-ghost" id="dlWa" type="button">' + tr('Send on WhatsApp') + '</button></div>' +
    (aiReady() ? '<div class="field"><label>' + tr('Ask Blaze to change it') + '</label><input id="dlChg" type="text" autocomplete="off" placeholder="' + esc(tr('For example: make it shorter and more polite')) + '"></div>' +
      '<div class="actions"><button class="btn btn-ghost" id="dlChgGo" type="button">' + tr('Change it') + '</button><button class="btn btn-ghost" id="dlChgUndo" type="button" style="display:none;">' + tr('Undo the change') + '</button></div>' : '') +
    '<div class="actions">' + (ask && aiReady() ? '<button class="btn btn-ghost" id="dlAi" type="button">' + tr('Write with AI') + '</button>' : '') + '<button class="btn btn-ghost" id="dlX" type="button">' + tr('Close') + '</button></div>');
  var box = ov.querySelector('#dlText'), note = ov.querySelector('#dlNote');
  async function make(){ var ok = await ensureJsPDF(); if(!ok){ toast(tr('Couldn’t load the PDF engine, check your connection and try again')); return null; } return docPdf(box.value); }
  ov.querySelector('#dlPdf').addEventListener('click', async function(){ var d = await make(); if(d){ var ok = await saveGeneratedPdf(d, 'letter-' + todayKey() + '.pdf'); if(ok) toast(tr('Downloaded')); } });
  ov.querySelector('#dlPr').addEventListener('click', async function(){ var d = await make(); if(d) printPdfDoc(d); });
  ov.querySelector('#dlX').addEventListener('click', closeModal);
  ov.querySelector('#dlCopy').addEventListener('click', function(){ try{ navigator.clipboard.writeText(box.value).then(function(){ toast(tr('Copied')); }, function(){ box.select(); document.execCommand('copy'); toast(tr('Copied')); }); }catch(e){ box.select(); try{ document.execCommand('copy'); toast(tr('Copied')); }catch(x){} } });
  ov.querySelector('#dlWa').addEventListener('click', function(){ try{ window.open('https://wa.me/?text=' + encodeURIComponent(box.value), '_blank', 'noopener'); }catch(e){} });
  var chg = ov.querySelector('#dlChgGo'), chgIn = ov.querySelector('#dlChg'), chgUndo = ov.querySelector('#dlChgUndo'), prevText = null;
  if(chgIn && instr) chgIn.value = instr;
  if(chg) chg.addEventListener('click', function(){
    var instr = chgIn.value.trim(); if(!instr){ note.textContent = tr('Tell Blaze what to change first.'); return; }
    var before = box.value; chg.disabled = true; note.textContent = tr('Changing it, this can take a few minutes on a small computer.');
    aiAsk('Rewrite the document below with this change: ' + instr.slice(0, 300) + '. Keep every name, amount and date exactly as written. Give only the new document.\n\n' + before.slice(0, 3000)).then(function(a){
      chg.disabled = false;
      if(box.value !== before){ note.textContent = tr('You changed the text meanwhile, so it was left as you wrote it.'); return; }
      prevText = before; box.value = a.text; chgUndo.style.display = ''; chgIn.value = ''; note.textContent = [tr('Changed by AI. Read it again and check the names, amounts and dates.')].concat(a.notes || []).join(' ');
    }, function(e){ chg.disabled = false; note.textContent = aiErrorText(e); });
  });
  if(chgUndo) chgUndo.addEventListener('click', function(){ if(prevText !== null){ box.value = prevText; prevText = null; chgUndo.style.display = 'none'; note.textContent = tr('Change undone.'); } });
  var ai = ov.querySelector('#dlAi');
  if(ai) ai.addEventListener('click', function(){
    var before = box.value; ai.disabled = true; note.textContent = tr('Writing, this can take a few minutes on a small computer.');
    aiAsk(ask).then(function(a){
      ai.disabled = false;
      if(box.value !== before){ note.textContent = tr('You changed the letter, so it was left as you wrote it.'); return; }
      box.value = a.text; note.textContent = [tr('Written by AI. Check the names, amounts and dates.')].concat(a.notes || []).join(' ');
    }, function(e){ ai.disabled = false; note.textContent = aiErrorText(e); });
  });
  if(autorun && ai) setTimeout(function(){ ai.click(); }, 400);
}
/* "how do I ..." and "where do I ..." are answered at once from the app's own training lessons, so no AI is needed */
function appHelpAnswer(q){
  if(!/^(please\s+)?(how\s+(do|can|would|should)\s+(i|we|you)|how\s+to|where\s+(do|can)\s+(i|we)|where\s+is|where's|show me how)\b/.test(q)) return null;
  if(/\b(refunds?|void)\b/.test(q)) return { text:'Refunding or voiding a sale', lines:['1. Open Sales and refunds and find the sale by receipt number, customer or cashier.', '2. Tap the sale, then tap Refund items. Enter how many to refund.', '3. A manager or the owner must approve it. It cannot be undone.', 'Void sale cancels the whole sale, only on the day it was made and before the till is closed.'], go:'sales', label:'Open sales', run:function(){ openSalesLedgerSheet(); } };
  if(/\b(quote|quotation)s?\b/.test(q)) return { text:'Sending a quote', lines:['1. Type it to me, for example: quote 2 bread for Maria. Then tap Confirm.', '2. The quote opens. Tap WhatsApp or Email to send it, or Download to save the PDF.'], go:'quotes', label:'Open quotes', run:function(){ openQuotesSheet(); } };
  var stop = /^(please|how|do|does|can|would|should|we|you|to|where|is|show|me|the|an|in|on|of|for|my|our|with|and|pesa|app|see|find|it|at)$/;
  var stem = function(w){ var s = w.replace(/(ing|es|s|e)$/, ''); return s.length >= 3 ? s : w; };
  var clean = function(x){ return String(x).toLowerCase().replace(/back(ed|ing)? up/g, 'backup'); };
  var toks = clean(q).split(/[^a-z0-9]+/).filter(function(w){ return w.length > 1 && !stop.test(w); }).map(stem);
  if(!toks.length) return null;
  var has = function(hay, w){ return (' ' + hay).indexOf(' ' + w) >= 0; }, best = null;
  lessonsForRole().forEach(function(l){ (l.slides || []).forEach(function(sl){
    var title = clean(sl.title || ''), head = clean(l.title) + ' ' + title, hay = head + ' ' + clean([sl.text, sl.where, sl.tip, (sl.steps || []).join(' ')].join(' '));
    if(!toks.every(function(w){ return has(hay, w); })) return;
    var inTitle = toks.filter(function(w){ return has(title, w); }).length;
    if(!inTitle) return;
    var score = inTitle * 4 + toks.filter(function(w){ return has(head, w); }).length + ((sl.steps || []).length ? 1 : 0) - title.length / 200;
    if(!best || score > best.score) best = { score:score, slide:sl, lesson:l };
  }); });
  if(!best) return null;
  var sl = best.slide, lines = [];
  if(sl.text) lines.push(sl.text);
  (sl.steps || []).forEach(function(x, i){ lines.push((i + 1) + '. ' + x); });
  if(sl.where) lines.push('Where: ' + sl.where);
  if(sl.tip) lines.push('Tip: ' + sl.tip);
  return { text:sl.title || best.lesson.title, lines:lines };
}
/* returns an assistant reply for a document request, or null when the text is something else */
function docsAiParse(raw, depth){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m;
  var vsw = docVoiceSwitchRequest(t); if(vsw) return vsw;
  var msr = docMemorySheetRequest(t); if(msr) return msr;
  var mcr = docMacroRequest(t, depth); if(mcr) return mcr;
  var rda = docReadAloudRequest(t, depth); if(rda) return rda;
  if(!/^(?:remember|learn|note|keep in mind|when i say|forget|unlearn)\b/i.test(t)) t = docApplyAlias(t);
  var lead = '^(?:please\\s+|can you\\s+|could you\\s+)?(?:(?:make|create|prepare|write|draft|generate|print|download|do|give)\\s+)?(?:me\\s+)?(?:(?:a|an|the|new)\\s+)?';
  var re = function(s){ return new RegExp(lead + s, 'i'); };
  if((m = t.match(re('(quote|quotation|invoice)\\s+for\\s+([^:]+?)\\s*(?::|\\bwith\\b)\\s*(.+)$')))) return docSaleDocument(/^i/i.test(m[1]) ? 'invoice' : 'quote', m[2].trim(), m[3]);
  if((m = t.match(re('(quote|quotation|invoice)\\s+(?:of\\s+|with\\s+)?(\\d.+?)\\s+(?:for|to)\\s+(.+)$')))) return docSaleDocument(/^i/i.test(m[1]) ? 'invoice' : 'quote', m[3].trim(), m[2]);
  var sfb = docSaleFallback(t); if(sfb) return sfb;
  /* "make a quote" with no lines yet: open the form itself instead of explaining how, filled with the customer when one is named */
  if(!/^(how|where|what|why|when|can i|explain|tell me|show me how)\b/i.test(t) && !/\d/.test(t) && (m = t.match(/\b(make|create|new|start|write|prepare|draft|do|raise|need|want|open)\b.*?\b(quote|quotation|invoice)\b(?:\s+(?:for|to)\s+(.+))?$/i))){
    var kind = /^i/i.test(m[2]) ? 'invoice' : 'quote', who2 = m[3] ? docCustomer(m[3].trim()) : null, nm = who2 ? (who2.one ? who2.one.name : m[3].trim().replace(/\b\w/g, function(x){ return x.toUpperCase(); })) : '';
    if(who2 && who2.several && who2.several.length > 1) return { text:'Several customers match ' + m[3] + '. Which one?', lines:who2.several.slice(0, 6).map(function(x){ return x.name; }) };
    return { text:'Opening a new ' + kind + (nm ? ' for ' + nm : '') + '. Add the items and save it there.', open:true, run:function(){
      if(kind === 'quote'){ openDocForm('quote'); if(nm) setTimeout(function(){ var sel = document.getElementById('dfCust'), nmI = document.getElementById('dfName'), ct = document.getElementById('dfContact');
        if(sel && who2.one){ sel.value = who2.one.id; try{ sel.dispatchEvent(new Event('change')); }catch(e){} } if(nmI && !nmI.value) nmI.value = nm; if(ct && !ct.value && who2.one) ct.value = docContact(who2.one); }, 150); }
      else openInvoiceSheet(nm ? { billToName:nm, billToContact:docContact(who2.one), customerId:who2.one ? who2.one.id : null, items:[] } : undefined);
    } };
  }
  if(/^(hey|hi|hello|hallo|howzit|hey there|hi there)(\s+blaze)?[\s!.]*$/i.test(t))
    return { text:'Hello! I am Blaze, the assistant in Pesa. Ask me about your sales, stock or customers, or tap one of the buttons below.' };
  if(/^(thanks|thank you|thanks blaze|thank you blaze|ok|okay|cool|great|nice)[\s!.]*$/i.test(t))
    return { text:'You are welcome. Ask me anything else about your shop.' };
  if(/^(hey\s+|hi\s+)?(blaze[\s,]+)?how are you( today| doing)?[\s?!.]*$/i.test(t))
    return { text:'I am well, thank you. How can I help with your shop?' };
  if(/^(hey\s+|hi\s+)?(blaze[\s,]+)?(how old are you|what is your age|what's your age|your age)(\s+blaze)?$/i.test(t))
    return { text:'I do not have an age like a person does. I am Blaze, the assistant in Pesa, built by Mula Pride Technologies.' };
  if(/^(hey\s+|hi\s+)?(blaze[\s,]+)?(who are you|what is your name|what's your name|who (made|built|created) you|what are you)(\s+blaze)?$/i.test(t))
    return { text:'I am Blaze, the assistant in Pesa, built by Mula Pride Technologies.' };
  var dm = docDemoStockRequest(t); if(dm) return dm;
  var sl = docSellManyRequest(t); if(sl) return sl;
  var fst = docFinStatementsRequest(t); if(fst) return fst;
  var br = docBriefRequest(t); if(br) return br;
  var rm = docRemindRequest(t); if(rm) return rm;
  var eos = docEodSpeakRequest(t); if(eos) return eos;
  var bq = docBooksQuestionRequest(t); if(bq) return bq;
  var ins = docInsightRequest(t); if(ins) return ins;
  var lr = docLearnRequest(t); if(lr) return lr;
  var sgr = docSuggestRequest(t); if(sgr) return sgr;
  var fl = docFillRequest(t); if(fl) return fl;
  var tl = docTillRequest(t); if(tl) return tl;
  var pop = docPlanOpenRequest(t); if(pop) return pop;
  var pln = docPlanRequest(t); if(pln) return pln;
  var sto = docSupplierOwedRequest(t); if(sto) return sto;
  var stm = docStatementRequest(t); if(stm) return stm;
  var cc = docCostChangeRequest(t); if(cc) return cc;
  var pt = docPriceTargetRequest(t); if(pt) return pt;
  var cs = docCountSheetRequest(t); if(cs) return cs;
  var so = docSupplierOrderRequest(t); if(so) return so;
  var dc = docDebtorChaseRequest(t); if(dc) return dc;
  var stk = docStockTakeRequest(t); if(stk) return stk;
  var sm = docSummaryRequest(t); if(sm) return sm;
  var ex = docExpenseRequest(t); if(ex) return ex;
  var ci = docCustomerInsightRequest(t); if(ci) return ci;
  var mg = docMarginRequest(t); if(mg) return mg;
  var cw = docCashierWatchRequest(t); if(cw) return cw;
  var cl = docChangeLogRequest(t); if(cl) return cl;
  var cm = docCustomerMessageRequest(t); if(cm) return cm;
  var eod = docEndDayRequest(t); if(eod) return eod;
  var bd = docBirthdayRequest(t); if(bd) return bd;
  var ly = docLoyaltyRequest(t); if(ly) return ly;
  var ppl = docPlainPlRequest(t); if(ppl) return ppl;
  var pf = docProfileRequest(t); if(pf) return pf;
  var ft = docFetchRequest(t); if(ft) return ft;
  var lk = docLookRequest(t); if(lk) return lk;
  var mo = docMoreRequest(t); if(mo) return mo;
  var ac = docActionRequest(t); if(ac) return ac;
  var dd = docAttachedRequest(t); if(dd) return dd;
  var adr = docAdRequest(t); if(adr) return adr;
  var wr = docWriteRequest(t); if(wr) return wr;
  var stu = docStudioRequest(t);
  if(stu) return stu;
  var goTo = docGoRequest(t.toLowerCase());
  if(goTo) return goTo;
  var stk = docStockImportRequest(t.toLowerCase());
  if(stk) return stk;
  var help = appHelpAnswer(t.toLowerCase());
  if(help) return help;
  var rep = docReportRequest(t.toLowerCase());
  if(rep) return rep;
  if((m = t.match(re('(?:(?:payment|friendly)\\s+)?reminder(?:\\s+letter)?\\s+(?:for|to)\\s+(.+)$')))){
    var c = docCustomer(m[1]);
    if(!c.one) return { text:c.several && c.several.length ? 'Which customer do you mean?' : 'I could not find a customer called ' + m[1] + '.', lines:(c.several || []).slice(0, 6).map(function(x){ return x.name; }) };
    if(!(Number(c.one.balance) > 0)) return { text:c.one.name + ' does not owe you anything, so I did not write a reminder.' };
    return { text:'Make a payment reminder for ' + c.one.name + ', who owes ' + fmtMoney(c.one.balance) + ', and get the PDF ready?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishLetter('Payment reminder', docLetterTemplate('reminder', c.one.name, c.one), '', 'reminder-' + c.one.name.replace(/\s+/g, '-') + '-' + todayKey() + '.pdf'); }, 250); }, 300);
      return 'Making the reminder now.';
    } };
  }
  if((m = t.match(re('letter\\s+(?:to|for)\\s+(.+?)(?:\\s+(?:about|regarding|saying(?:\\s+that)?)\\s+(.+))?$')))){
    var who = docCustomer(m[1]).one, name = who ? who.name : m[1].replace(/\b\w/g, function(x){ return x.toUpperCase(); }), topic = (m[2] || '').trim();
    var ask = topic ? 'Write a short, polite business letter to ' + name + ' from ' + senderIdentity().name + ' about: ' + topic.slice(0, 500) + '. Give only the letter. Do not invent amounts or dates.' : '';
    if(!topic) return { text:'Open a letter to ' + name + '?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ openLetterSheet('Letter to ' + name, docLetterTemplate('letter', name, who, topic), ask); }, 250); }, 300);
      return 'Opening the letter.';
    } };
    return { text:'Write the letter to ' + name + ' about ' + topic + ' and get the PDF ready?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishLetter('Letter to ' + name, docLetterTemplate('letter', name, who, topic), ask, 'letter-' + name.replace(/\s+/g, '-') + '-' + todayKey() + '.pdf'); }, 250); }, 300);
      return 'Writing the letter now.';
    } };
  }
  if((m = t.match(re('(notice|announcement|memo|policy)\\s+(?:to\\s+(.+?)\\s+)?(?:about|regarding|on|saying(?:\\s+that)?)\\s+(.+)$')))){
    var kind2 = m[1].toLowerCase(), to2 = (m[2] || '').trim(), topic2 = m[3].trim(), title2 = kind2.charAt(0).toUpperCase() + kind2.slice(1);
    var ask2 = 'Write a short, clear ' + kind2 + ' from ' + senderIdentity().name + (to2 ? ' to ' + to2 : '') + ' about: ' + topic2.slice(0, 500) + '. Give only the ' + kind2 + '. Do not invent amounts, dates or rules.';
    return { text:'Write the ' + kind2 + (to2 ? ' to ' + to2 : '') + ' about ' + topic2 + ' and get the PDF ready?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ docFinishLetter(title2, docNoticeTemplate(kind2, to2, topic2), ask2, kind2 + '-' + todayKey() + '.pdf'); }, 250); }, 300);
      return 'Writing the ' + kind2 + ' now.';
    } };
  }
  return null;
}

/* "take me to team in settings": flips straight to the page or the part of Settings. Each page keeps its own password and role checks. */
var DOC_GO = [
  ['team|staff|employees?|my team|team list', 'Team', function(){ openTeamSheet(); }],
  ['add (an )?(employee|staff( member)?|cashier)|invite staff', 'Team', function(){ openTeamSheet(); }],
  ['settings?', 'Settings', function(){ openSettingsSheet(); }],
  ['(blaze|ai|assistant)', 'Pesa AI settings', function(){ openAiSettingsSheet(); }],
  ['add (a )?product|new product', 'New product', function(){ setTab('stock'); setTimeout(openProductSheet, 150); }],
  ['add (a )?customer|new customer', 'New customer', function(){ setTab('credit'); setTimeout(openCustomerSheet, 150); }],
  ['sales and refunds|refunds?', 'Sales and refunds', function(){ openSalesLedgerSheet(); }],
  ['quotes?', 'Quotes', function(){ openQuotesSheet(); }],
  ['debtors|who owes( me)?', 'Debtors', function(){ openDebtorsSheet(); }],
  ['account|password|change (my )?password|my sign in', 'Account', function(){ docShowSetting('Account'); }],
  ['shop|shop name|low stock alert', 'Shop settings', function(){ docShowSetting('Shop name'); }],
  ['company|company details', 'Company details', function(){ docShowSetting('Company details'); }],
  ['language', 'Language', function(){ docShowSetting('Language'); }],
  ['invoice branding|branding|logo|letterhead|slogan', 'Invoice branding', function(){ docShowSetting('Invoice branding'); }],
  ['(document )?(template|design)s?', 'Design my documents', function(){ openDocDesign(); }],
  ['(document |app )?font', 'Document and app font', function(){ docShowSetting('Document and app font'); }],
  ['advanced|emailjs|pdf links?|whatsapp sending', 'Advanced', function(){ docShowSetting('Advanced'); }],
  ['cash drawer|printer|receipt printer|hardware', 'Cash drawer and printer', function(){ docShowSetting('Cash drawer'); }],
  ['tax records|namra', 'Tax records', function(){ docShowSetting('Tax records'); }],
  ['customer display', 'Customer display', function(){ docShowSetting('Customer display'); }],
  ['backups?|restore', 'Backups', function(){ docShowSetting('Backups'); }],
  ['notifications?|emails?', 'Notifications and email', function(){ docShowSetting('Notifications and email'); }],
  ['sync|cloud|cloud sync', 'Cloud sync', function(){ docShowSetting('Cloud sync and backup'); }],
  ['privacy|data controls|vat settings|tax settings', 'Privacy, tax and data controls', function(){ docShowSetting('Privacy, tax and data controls'); }],
  ['share( pesa| app)?', 'Share Pesa', function(){ docShowSetting('Share Pesa'); }],
  ['security|help|support|activity log', 'Security, help and about', function(){ docShowSetting('Security, help and about'); }]
];
function docShowSetting(label){
  openSettingsSheet();
  setTimeout(function(){
    var want = String(tr(label)).toLowerCase(), sheet = document.querySelector('.overlay .sheet'); if(!sheet) return;
    var all = sheet.querySelectorAll('summary .st-t, .section-title, label, button'), el = null;
    for(var i = 0; i < all.length && !el; i++) if(String(all[i].textContent).trim().toLowerCase().indexOf(want) === 0) el = all[i];
    if(!el) return;
    if(el.className === 'st-t'){ el = el.closest('details'); el.open = true; }
    for(var d = el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    el.scrollIntoView({ block:'start' }); el.style.outline = '2px solid #F2B529'; el.style.outlineOffset = '3px';
    setTimeout(function(){ el.style.outline = ''; el.style.outlineOffset = ''; }, 2500);
  }, 350);
}
function docGoRequest(q){
  var verb = /^(please\s+|can you\s+|could you\s+|blaze[\s,]+)*(take me to|bring me to|go to|goto|open|show me|navigate to|switch to|flip to|direct me to|i want to go to|lead me to)\s+/;
  var said = verb.test(q), rest = q.replace(verb, '');
  if(!said && !/\s(settings?|page)$/.test(q)) return null;
  var core = rest.replace(/\b(the|my|page|screen|section|tab|menu|in|on|under|of|please)\b/g, ' ').replace(/\s+/g, ' ').trim();
  var inner = core.replace(/\bsettings?\b/g, ' ').replace(/\s+/g, ' ').trim() || core;
  for(var i = 0; i < DOC_GO.length; i++) if(new RegExp('^(' + DOC_GO[i][0] + ')$').test(inner)) return { text:'Opening ' + DOC_GO[i][1] + '.', open:true, run:DOC_GO[i][2] };
  return null;
}


/* ---- stock import: "import my stock", "migrate my stock from this file", "sort out this csv" ---- */
function stkIsStockFile(text){
  try{ var r = stkParse(text); var m = r.map || {}; return r.rows.length > 0 && m.name != null && (m.sell != null || m.cost != null || m.qty != null); }catch(e){ return false; }
}
/* opens the bulk add sheet on the CSV tab with the file already read, so the owner only checks the preview and taps Add */
function stkOpenPreview(text){
  openBulkAddSheet();
  var tab = document.querySelector('#bulkTabs [data-btab="csv"]'); if(tab) tab.click();
  var st = document.getElementById('bulkCsvStatus'); if(st) bulkLoadCsvText(String(text || ''), st);
}
/* opens the import sheet on the CSV tab and offers the file picker at once; if the phone blocks that, the owner taps Choose a .csv file */
function stkPickFile(){
  openBulkAddSheet();
  var tab = document.querySelector('#bulkTabs [data-btab="csv"]'); if(tab) tab.click();
  try{ var inp = document.getElementById('bulkCsvInput'); if(inp) inp.click(); }catch(e){}
}
function docStockImportRequest(q){
  if(/^(how|where|what|why|when|can i|explain|tell me|show me how)\b/.test(q)) return null;
  var verb = /\b(import|migrat\w*|upload|load|sort|sorting|bring|move|transfer|convert|read|put|take over)\b/.test(q), noun = /\b(stock|products?|inventory|items|csv|spreadsheet|excel|price ?list|file)\b/.test(q);
  if(!(verb && noun)) return null;
  if(/\b(customers?|suppliers?|staff|sales?|report|expenses?)\b/.test(q) && !/\bstock|products?\b/.test(q)) return null;
  var text = (typeof _ai !== 'undefined' && _ai.doc) || '';
  if(text){
    var r = stkParse(text);
    if(!r.rows.length) return { text:'I could not find any products in the attached file. Check that it is a CSV file with a column for the product names.', lines:(r.issues || []).map(function(x){ return x.text; }) };
    var lines = stkSummaryLines(r).concat((r.issues || []).slice(0, 5).map(function(x){ return (x.level === 'info' ? '' : 'Check: ') + x.text; }));
    return { text:'I read your file and sorted it out. Open the import preview? Nothing is added until you tap Add there.', lines:lines, confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ stkOpenPreview(text); }, 250); }, 300);
      return 'Opening the preview.';
    } };
  }
  return { text:'Choose your stock file (a CSV from Excel, Google Sheets or your old system). I will read it, sort out the columns and numbers, and show you a preview. Nothing is added until you confirm.', go:'stockfile', label:'Choose CSV file', run:stkPickFile };
}

/* ---- easier to use: tap buttons, forgiving spelling, and no dead ends ---- */
/* each choice is [label, what to ask, true when the owner still has to type a name or amount] */
var DOC_QUICK = [
  ['Today’s sales', 'how much did I sell today?'], ['Who owes me', 'who owes me?'], ['Sales report', 'report for this month'],
  ['Make a quote', 'make a quote'], ['Import my stock', 'import my stock'], ['Demo stock', 'add 100 demo products'], ['Make an advert', 'make an advert for Pesa'], ['Add an expense', 'add expense ', true], ['Refund a sale', 'how do i do a refund'], ['Team', 'take me to team']
];
function docChoiceHtml(list){
  return '<div class="ag-btns ag-choices">' + (list || []).map(function(c){ return '<button type="button" class="btn btn-ghost" data-ag-c="' + esc(c[1]) + '" data-ag-fill="' + (c[2] ? 1 : 0) + '">' + esc(tr(c[0])) + '</button>'; }).join('') + '</div>';
}
function docWireChoices(root, inp, ask){
  root.querySelectorAll('[data-ag-c]').forEach(function(b){ b.addEventListener('click', function(){
    var t = b.getAttribute('data-ag-c');
    if(b.getAttribute('data-ag-fill') === '1'){ inp.value = t; inp.focus(); } else ask(t);
  }); });
}
/* the choices closest to what was typed, for when the assistant did not understand */
function docClosest(q){
  var words = String(q || '').toLowerCase().split(/[^a-z]+/).filter(function(w){ return w.length > 2; });
  var scored = DOC_QUICK.map(function(c){ var hay = (c[0] + ' ' + c[1]).toLowerCase(); return { c:c, n:words.filter(function(w){ return hay.indexOf(w) >= 0; }).length }; });
  return scored.sort(function(a, b){ return b.n - a.n; }).slice(0, 4).map(function(x){ return x.c; });
}
var DOC_WORDS = ['customer','invoice','quote','report','expense','product','settings','reminder','letter','supplier','stock','sales','price','message','backup','accountant','refund','today','yesterday','month','language','printer','profit','branches','training','dashboard','receipt'];
function docOneOff(a, b){
  if(a === b || Math.abs(a.length - b.length) > 1) return false;
  var i = 0; while(i < a.length && a[i] === b[i]) i++;
  if(a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/* fixes one letter slips in command words only. Names of products, customers and staff are left as typed. */
function docFixTypos(text){
  var names = ' ' + [].concat(State.products || [], State.customers || [], State.users || []).map(function(x){ return String(x.name || '').toLowerCase(); }).join(' ') + ' ';
  return String(text).replace(/[A-Za-z]{5,}/g, function(w){
    var l = w.toLowerCase();
    if(DOC_WORDS.indexOf(l) >= 0 || DOC_WORDS.indexOf(l.replace(/s$/, '')) >= 0 || names.indexOf(' ' + l + ' ') >= 0) return w;
    var hit = DOC_WORDS.filter(function(v){ return docOneOff(l, v); });
    return hit.length === 1 ? hit[0] : w;
  });
}
/* reads the request as typed first; only if that makes no sense, tries again with the spelling fixed */
function docSmartParse(t){
  var r = agentParse(t);
  if(!/^I did not understand/.test(r.text)) return r;
  var fixed = docFixTypos(t); if(fixed === t) return r;
  var r2 = agentParse(fixed);
  if(/^I did not understand/.test(r2.text)) return r;
  r2.lines = ['I read that as: ' + fixed].concat(r2.lines || []);
  return r2;
}

/* ---- look before you print or download: every document is shown on screen first ----
 * Draws the pages as a picture, so it works on phones too. Resolves true to carry on, false when the person closes it.
 * If a preview cannot be drawn, the job carries on so nothing is ever blocked. */

/* ---- Pesa and Blaze double check the figures before anything is previewed, then the owner confirms ---- */
var _pcBooks = { at:0, rows:null };
function pcCents(x){ return Math.round((Number(x) || 0) * 100); }
function pcDraft(d){
  var r = [], add = function(level, name, detail){ r.push({ level:level, name:name, detail:detail || '' }); };
  if(!d) return r;
  var items = d.items || [];
  if(!items.length) add('fail', 'The document has no lines');
  else add('ok', items.length + ' line(s) found');
  var sub = 0, bad = 0, zero = 0;
  items.forEach(function(it){ var q = Number(it.qty), u = Number(it.unitPrice); if(!isFinite(q) || !isFinite(u) || q === 0) bad++; else sub += pcCents(q * u); if(u === 0) zero++; });
  if(bad) add('fail', bad + ' line(s) have a missing quantity or price');
  else add('ok', 'Every line has a quantity and a price, total ' + fmtMoney(sub / 100));
  if(zero) add('warn', zero + ' line(s) are priced at zero', 'Check they are free on purpose.');
  var tx = d.taxSnap;
  if(tx && tx.total != null){
    if(Math.abs(pcCents(tx.total) - sub) > 2) add('fail', 'The tax figures total ' + fmtMoney(tx.total) + ' but the lines add up to ' + fmtMoney(sub / 100));
    else add('ok', 'Tax figures agree with the lines');
    if(tx.registered && Math.abs(pcCents(tx.stdNet) + pcCents(tx.vat) - pcCents(tx.stdGross)) > 2) add('fail', 'VAT does not split cleanly: net plus VAT is not the gross amount');
    else if(tx.registered) add('ok', 'VAT split checked: net plus VAT equals gross');
  }
  if(Array.isArray(d.payments) && d.payments.length > 1){
    var ps = d.payments.reduce(function(a, q){ return a + pcCents(q.amount); }, 0), vo = d.voucher ? pcCents(Math.abs(d.voucher.amount)) : 0;
    if(Math.abs(ps + vo - sub) > 2) add('fail', 'The payments add up to ' + fmtMoney(ps / 100) + ' but the total is ' + fmtMoney(sub / 100));
    else add('ok', 'Payments add up to the total');
  }
  if(d.received != null && d.received !== '' && d.payMethod === 'cash' && pcCents(d.received) < sub - 2) add('warn', 'Cash received is less than the total', 'Check the change and the balance.');
  if(d.dueDateStr && d.dateStr && String(d.dueDateStr) < String(d.dateStr)) add('warn', 'The due date is before the invoice date');
  try{ var dAhead = d.dateStr ? btDiffDays(todayKey(), String(d.dateStr).slice(0, 10)) : 0; if(dAhead > 7) add('warn', 'The invoice date is ' + dAhead + ' days from today', 'Check the date is right before you save or send it.'); }catch(e){}
  if(!d.number) add('warn', 'There is no document number');
  try{ if(typeof taxInvoiceProblems === 'function') (taxInvoiceProblems(d) || []).forEach(function(m){ add('warn', String(m)); }); }catch(e){}
  return r;
}
function pcRows(kind, rows){
  var r = [], add = function(level, name, detail){ r.push({ level:level, name:name, detail:detail || '' }); };
  if(kind === 'stock' || kind === 'low'){
    var seen = {}, dup = 0, neg = 0, nop = 0, under = 0;
    (State.products || []).forEach(function(p){ var k = String(p.name || '').toLowerCase().trim(); if(seen[k]) dup++; seen[k] = 1; if((Number(p.stockQty) || 0) < 0) neg++; if(!(Number(p.sellPrice) > 0)) nop++; if(Number(p.costPrice) > 0 && Number(p.sellPrice) > 0 && dpMargin(p, p.sellPrice, p.costPrice) < 0) under++; });
    add(dup ? 'warn' : 'ok', dup ? dup + ' product name(s) appear twice' : 'No duplicate product names');
    add(neg ? 'fail' : 'ok', neg ? neg + ' product(s) have negative stock' : 'No negative stock');
    add(nop ? 'warn' : 'ok', nop ? nop + ' product(s) have no selling price' : 'Every product has a selling price');
    add(under ? 'warn' : 'ok', under ? under + ' product(s) sell below cost' : 'No product sells below cost');
  } else if(kind === 'customers' || kind === 'debtors'){
    var ph = {}, dp = 0, ng = 0, over = 0;
    (State.customers || []).forEach(function(c){ var k = String(c.phone || '').replace(/\D/g, ''); if(k){ if(ph[k]) dp++; ph[k] = 1; } if((Number(c.balance) || 0) < 0) ng++; if(Number(c.creditLimit) > 0 && Number(c.balance) > Number(c.creditLimit)) over++; });
    add(dp ? 'warn' : 'ok', dp ? dp + ' phone number(s) are used by two customers' : 'No shared phone numbers');
    add(ng ? 'warn' : 'ok', ng ? ng + ' customer(s) are in credit (negative balance)' : 'No negative balances');
    add(over ? 'warn' : 'ok', over ? over + ' customer(s) are over their credit limit' : 'Nobody is over their credit limit');
    if(kind === 'debtors'){ var sh = rows.reduce(function(a, x){ return a + pcCents(x[3]); }, 0), all = (State.customers || []).reduce(function(a, c){ return a + (Number(c.balance) > 0 ? pcCents(c.balance) : 0); }, 0); add(sh === all ? 'ok' : 'fail', sh === all ? 'The list total matches all customer balances: ' + fmtMoney(sh / 100) : 'The list total does not match the customer balances'); }
  } else if(kind === 'sales'){
    var off = 0, miss = 0, n = 0;
    (State.sales || []).forEach(function(s){ if(s.type === 'refund' || s.type === 'void') return; var lt = (s.items || []).reduce(function(a, i){ return a + pcCents(i.lineTotal != null ? i.lineTotal : (Number(i.qty) || 0) * (Number(i.unitPrice) || 0)); }, 0); n++; if(Math.abs(lt - pcCents(s.total)) > 2) off++; if(!(s.items || []).length) miss++; });
    add(off ? 'fail' : 'ok', off ? off + ' of ' + n + ' recorded sale(s) have lines that do not add up to the total' : 'All ' + n + ' recorded sales add up line by line');
    add(miss ? 'warn' : 'ok', miss ? miss + ' sale(s) have no lines' : 'Every sale has lines');
    var lt2 = rows.reduce(function(a, x){ return a + pcCents(x[4]); }, 0); add('ok', 'The list shows ' + rows.length + ' sales totalling ' + fmtMoney(lt2 / 100));
  }
  return r;
}
async function pcBooks(){
  if(_pcBooks.rows && Date.now() - _pcBooks.at < 60000) return _pcBooks.rows;
  var out = [];
  try{ if(typeof integrityChecks === 'function'){ var rows = await integrityChecks(); var f = rows.filter(function(x){ return x.level === 'fail'; }), w = rows.filter(function(x){ return x.level === 'warn'; }), ok = rows.length - f.length - w.length;
    out.push({ level:f.length ? 'fail' : 'ok', name:'Books and VAT checks: ' + ok + ' passed, ' + f.length + ' failed, ' + w.length + ' to review' });
    f.concat(w).slice(0, 4).forEach(function(x){ out.push({ level:x.level, name:x.name, detail:x.detail }); }); } }catch(e){ out.push({ level:'warn', name:'The books check could not run' }); }
  _pcBooks = { at:Date.now(), rows:out }; return out;
}
function pcHtml(rows, who){
  var bad = rows.filter(function(x){ return x.level === 'fail'; }).length, warn = rows.filter(function(x){ return x.level === 'warn'; }).length;
  var head = bad ? bad + ' problem(s) found. Please look before you confirm.' : warn ? 'Checked. ' + warn + ' thing(s) to look at.' : 'Checked. Everything adds up.';
  return '<div style="font-weight:800;margin-bottom:4px;color:' + (bad ? '#E74C3C' : warn ? '#F2B529' : '#6FD3A2') + ';">' + esc(tr(who || 'Checked by Pesa and Blaze')) + ': ' + esc(tr(head)) + '</div>' +
    rows.map(function(x){ var mk = x.level === 'ok' ? '✔' : x.level === 'warn' ? '!' : '✖', col = x.level === 'ok' ? '#6FD3A2' : x.level === 'warn' ? '#F2B529' : '#E74C3C'; return '<div style="font-size:12.5px;text-align:left;"><span style="color:' + col + ';font-weight:800;">' + mk + '</span> ' + esc(tr(x.name)) + (x.detail ? ' <span style="opacity:.75;">(' + esc(tr(x.detail)) + ')</span>' : '') + '</div>'; }).join('') +
    '<div style="font-size:11.5px;opacity:.7;text-align:left;margin-top:4px;">' + esc(tr('These checks look at the arithmetic and consistency of your records. Tax and legal wording is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.')) + '</div>';
}

/** The small pop up window every document shows before it is downloaded, printed or sent (owner, 2026-12-22). */
function pvPopup(label, fill, checksFor){
  return new Promise(function(resolve){
    var back = document.createElement('div'), done = false, cleanup = null;
    back.id = 'pvBack'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', tr('Preview'));
    back.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:9998;background:rgba(2,18,13,.72);display:flex;align-items:center;justify-content:center;padding:6px;';
    back.innerHTML = '<div id="pvCard" style="width:100%;max-width:1100px;height:100%;min-height:0;display:flex;flex-direction:column;background:linear-gradient(160deg,#0F6B4C 0%,#0A4A36 55%,#06291F 100%);border:1.5px solid #E5B454;border-radius:20px;box-shadow:0 14px 34px rgba(0,0,0,.55);overflow:hidden;">' +
      '<div id="pvHead" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;padding:6px 10px 2px;color:#F2C25A;font-weight:800;font-size:15px;flex:none;"><span>' + esc(tr('Preview')) + '</span></div>' +
      '<div id="pvBody" style="flex:1;min-height:0;overflow:auto;padding:0 6px;text-align:center;color:#CDEFE0;">' + esc(tr('Preparing the preview')) + '</div>' +
      '<div id="pvChecks" style="padding:4px 14px;color:#CDEFE0;background:rgba(0,0,0,.2);overflow:hidden;font-size:12.5px;flex:none;cursor:pointer;"></div>' +
      '<div style="display:flex;gap:10px;padding:6px 10px 8px;flex:none;"><button type="button" class="btn btn-ghost" id="pvNo" style="flex:1;color:#EAFBF3 !important;">' + esc(tr('Close')) + '</button><button type="button" class="btn btn-primary" id="pvGo" style="flex:2;">' + esc(tr(label)) + '</button></div></div>';
    document.body.appendChild(back);
    function finish(v){ if(done) return; done = true; document.removeEventListener('keydown', onKey, true); try{ if(cleanup) cleanup(); }catch(e){} back.remove(); resolve(v); }
    function onKey(e){ if(e.key === 'Escape'){ e.stopPropagation(); finish(false); } }
    document.addEventListener('keydown', onKey, true);
    back.querySelector('#pvNo').addEventListener('click', function(){ finish(false); });
    back.querySelector('#pvGo').addEventListener('click', function(){ finish(true); });
    back.addEventListener('mousedown', function(e){ if(e.target === back) finish(false); });
    var body = back.querySelector('#pvBody'), cbox = back.querySelector('#pvChecks'), go = back.querySelector('#pvGo');
    function failed(){ if(!done) body.textContent = tr('The preview could not be drawn. You can still carry on.'); }
    function isDone(){ return done; }
    if(checksFor) (async function(){
      var rows = [];
      try{ rows = await checksFor(); }catch(e){ rows = [{ level:'warn', name:'The check could not finish' }]; }
      if(done) return; cbox.innerHTML = pcHtml(rows);
      /* one line, so the document gets the window; tap it for every check. Problems open by themselves. */
      var openChecks = function(on){ cbox.style.maxHeight = on ? '32vh' : 'none'; cbox.style.overflow = 'auto'; Array.prototype.forEach.call(cbox.children, function(el, i){ if(i) el.style.display = on ? '' : 'none'; }); cbox._open = on; };
      openChecks(rows.some(function(x){ return x.level === 'fail'; })); cbox.title = tr('Show or hide the checks'); cbox.addEventListener('click', function(){ openChecks(!cbox._open); });
      if(rows.some(function(x){ return x.level === 'fail'; })){ go.textContent = tr('Confirm anyway'); go.style.background = '#B03A2E'; }
      try{ logAudit('other', 'check', null, 'Pesa and Blaze checked a document before preview: ' + rows.filter(function(x){ return x.level === 'fail'; }).length + ' problems, ' + rows.filter(function(x){ return x.level === 'warn'; }).length + ' warnings'); }catch(e){}
    })(); else cbox.style.display = 'none';
    try{ fill(body, failed, isDone, function(fn){ cleanup = fn; }); }catch(e){ failed(); }
  });
}
function docPreview(doc, label){
  try{ if(localStorage.getItem('pesaNoPreview')) return Promise.resolve(true); }catch(e){}
  if(!doc || !doc.__cap) return Promise.resolve(true);
  return pvPopup(label, function(body, failed, isDone, setClean){
    xpPicture(doc, 'png').then(function(blob){
      if(isDone()) return; if(!blob) return failed();
      var url = URL.createObjectURL(blob); setClean(function(){ URL.revokeObjectURL(url); });
      body.innerHTML = '<img id="pvImg" alt="" style="width:100%;height:auto;background:#fff;border-radius:6px;">';
      body.firstChild.src = url;
    }, failed);
  }, async function(){ var rows = doc.__draft ? pcDraft(doc.__draft) : []; return rows.concat(await pcBooks()); });
}
/** The same small window for a PDF file that is about to be sent (email, WhatsApp, share list): the first pages are drawn from the file itself. */
function docPreviewFile(file, label){
  try{ if(localStorage.getItem('pesaNoPreview')) return Promise.resolve(true); }catch(e){}
  if(!file) return Promise.resolve(true);
  return pvPopup(label, function(body, failed, isDone){
    if(!/pdf/i.test(file.type || '') || typeof autoPdfLib !== 'function'){ body.textContent = tr('No preview for this file. You can still carry on.'); return; }
    autoPdfLib().then(function(lib){ return file.arrayBuffer().then(function(buf){ return lib.getDocument({ data:buf }).promise; }); }).then(async function(pdf){
      if(isDone()) return; body.innerHTML = '';
      for(var n = 1; n <= Math.min(pdf.numPages, 4); n++){
        var pg = await pdf.getPage(n), vp = pg.getViewport({ scale:2.4 }), cv = document.createElement('canvas');
        cv.width = vp.width; cv.height = vp.height; cv.style.cssText = 'width:100%;height:auto;background:#fff;border-radius:6px;margin-bottom:6px;';
        await pg.render({ canvasContext:cv.getContext('2d'), viewport:vp }).promise;
        if(isDone()) return; body.appendChild(cv);
      }
      if(pdf.numPages > 4){ var m = document.createElement('div'); m.style.cssText = 'font-size:12px;opacity:.8;padding:4px 0 8px;'; m.textContent = tr('Showing the first 4 pages'); body.appendChild(m); }
    }).catch(function(){ if(!isDone()) body.textContent = tr('The preview could not be drawn. You can still carry on.'); });
  }, null);
}
