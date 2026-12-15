/* ============================== DOCUMENTS FROM THE ASSISTANT ==============================
 * "quote 5 sugar and 2 bread for Maria", "invoice for Maria: 3 milk", "sales report for last month",
 * "payment reminder for John", "write a letter to John about the late delivery".
 * Prices and balances always come from the shop records, never from the AI. Nothing is saved before the owner confirms.
 * Blaze only drafts the wording of a letter, which the owner reads and edits. Wording avoids dashes on purpose. */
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
  var out = { items:[], problems:[] };
  String(list || '').split(/\s*(?:,|;|\+|\band\b)\s*/i).forEach(function(part){
    if(!part) return;
    var m = part.match(/^(\d+)\s*(?:x\s+|×\s*|units? of |of )?(.+)$/i), qty = m ? parseInt(m[1], 10) : 1, name = (m ? m[2] : part).trim();
    var f = docFindProducts(name);
    if(f.length === 1 && qty > 0) out.items.push({ productId:f[0].id, desc:f[0].name, qty:qty, unitPrice:Number(f[0].sellPrice) || 0 });
    else if(f.length > 1) out.problems.push(name + ': which one? ' + f.slice(0, 5).map(function(p){ return p.name; }).join(', '));
    else out.problems.push(name + ': not in your stock list');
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
function docSaveQuote(name, cust, items){
  var n = State.settings.quoteNextNumber || 1, number = 'QUO-' + String(n).padStart(4, '0');
  var data = { billToName:name, billToContact:docContact(cust), customerId:cust ? cust.id : null, items:items, total:btItemsTotal(items), notes:'', validUntil:'',
    number:number, status:'open', dateStr:todayKey(), createdAt:new Date().toISOString(), createdBy:State.session ? State.session.name : '' };
  var d = refs.quotes.doc(); d.set(data); btSave({ quoteNextNumber:n + 1 });
  logAudit('create', 'quote', d.id, 'Pesa AI Assistant created quote ' + number + ' for ' + name + ', ' + fmtMoney(data.total) + ' at the owner request');
  return { id:d.id, data:data };
}
function docSaleDocument(kind, custName, list){
  var found = docItems(list);
  if(found.problems.length) return { text:'I could not make the ' + kind + ' yet. Please check these and ask again.', lines:found.problems };
  if(!found.items.length) return { text:'Tell me what to put on it, for example: ' + kind + ' 2 bread and 1 milk for Maria.' };
  var c = docCustomer(custName);
  if(c.several && c.several.length > 1) return { text:'Several customers match ' + custName + '. Which one?', lines:c.several.slice(0, 6).map(function(x){ return x.name; }) };
  var name = c.one ? c.one.name : custName.replace(/\b\w/g, function(x){ return x.toUpperCase(); });
  var lines = found.items.map(function(i){ return i.qty + ' x ' + i.desc + ' at ' + fmtMoney(i.unitPrice) + ' = ' + fmtMoney(i.qty * i.unitPrice); });
  lines.push('Total ' + fmtMoney(btItemsTotal(found.items)));
  if(kind === 'quote') return { text:'Save this quote for ' + name + '?', lines:lines, confirm:function(){
    var s = docSaveQuote(name, c.one, found.items);
    setTimeout(function(){ closeModal(); setTimeout(function(){ openQuoteView(s.id, s.data); }, 250); }, 300);
    return 'Quote ' + s.data.number + ' saved. Opening it now.';
  } };
  return { text:'Open a new invoice for ' + name + ' with these lines? You check it and save it on the next screen.', lines:lines, confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ openInvoiceSheet({ billToName:name, billToContact:docContact(c.one), customerId:c.one ? c.one.id : null, items:found.items }); }, 250); }, 300);
    return 'Opening the invoice. It is not saved until you save it there.';
  } };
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
  return { text:'Make the report from ' + fmtDateNice(rg.from) + ' to ' + fmtDateNice(rg.to) + '?', confirm:function(){
    setTimeout(function(){ closeModal(); setTimeout(function(){ openRecordDocSheet(tr('Report'), fmtDateNice(rg.from) + ' · ' + fmtDateNice(rg.to), function(){ return buildReportPdfForRange(rg.from, rg.to); }, 'report-' + rg.from + '-to-' + rg.to + '.pdf'); }, 250); }, 300);
    return 'Opening the report.';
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
function openLetterSheet(title, text, ask, instr){
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(title) + '</h2></div>' +
    '<div class="field"><label>' + tr('Letter') + '</label><textarea id="dlText" rows="14" style="width:100%;">' + esc(text) + '</textarea></div>' +
    '<div id="dlNote" style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">' + esc(tr('Read it before you send it.')) + '</div>' +
    '<div class="actions"><button class="btn btn-primary" id="dlPdf" type="button">' + tr('Download') + '</button><button class="btn btn-ghost" id="dlPr" type="button">' + tr('Print') + '</button></div>' +
    (aiReady() ? '<div class="field"><label>' + tr('Ask Blaze to change it') + '</label><input id="dlChg" type="text" autocomplete="off" placeholder="' + esc(tr('For example: make it shorter and more polite')) + '"></div>' +
      '<div class="actions"><button class="btn btn-ghost" id="dlChgGo" type="button">' + tr('Change it') + '</button><button class="btn btn-ghost" id="dlChgUndo" type="button" style="display:none;">' + tr('Undo the change') + '</button></div>' : '') +
    '<div class="actions">' + (ask && aiReady() ? '<button class="btn btn-ghost" id="dlAi" type="button">' + tr('Write with AI') + '</button>' : '') + '<button class="btn btn-ghost" id="dlX" type="button">' + tr('Close') + '</button></div>');
  var box = ov.querySelector('#dlText'), note = ov.querySelector('#dlNote');
  async function make(){ var ok = await ensureJsPDF(); if(!ok){ toast(tr('Couldn’t load the PDF engine, check your connection and try again')); return null; } return docPdf(box.value); }
  ov.querySelector('#dlPdf').addEventListener('click', async function(){ var d = await make(); if(d){ var ok = await saveGeneratedPdf(d, 'letter-' + todayKey() + '.pdf'); if(ok) toast(tr('Downloaded')); } });
  ov.querySelector('#dlPr').addEventListener('click', async function(){ var d = await make(); if(d) printPdfDoc(d); });
  ov.querySelector('#dlX').addEventListener('click', closeModal);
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
function docsAiParse(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), m;
  var lead = '^(?:please\\s+|can you\\s+|could you\\s+)?(?:(?:make|create|prepare|write|draft|generate|print|download|do|give)\\s+)?(?:me\\s+)?(?:(?:a|an|the|new)\\s+)?';
  var re = function(s){ return new RegExp(lead + s, 'i'); };
  if((m = t.match(re('(quote|quotation|invoice)\\s+for\\s+([^:]+?)\\s*(?::|\\bwith\\b)\\s*(.+)$')))) return docSaleDocument(/^i/i.test(m[1]) ? 'invoice' : 'quote', m[2].trim(), m[3]);
  if((m = t.match(re('(quote|quotation|invoice)\\s+(?:of\\s+|with\\s+)?(\\d.+?)\\s+(?:for|to)\\s+(.+)$')))) return docSaleDocument(/^i/i.test(m[1]) ? 'invoice' : 'quote', m[3].trim(), m[2]);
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
  if(/^(hey|hi|hello|hallo|howzit|good (morning|afternoon|evening)|hey there|hi there)(\s+blaze)?[\s!.]*$/i.test(t))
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
  var dd = docAttachedRequest(t); if(dd) return dd;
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
    return { text:'Open a payment reminder for ' + c.one.name + ', who owes ' + fmtMoney(c.one.balance) + '?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ openLetterSheet('Payment reminder', docLetterTemplate('reminder', c.one.name, c.one), ''); }, 250); }, 300);
      return 'Opening the letter.';
    } };
  }
  if((m = t.match(re('letter\\s+(?:to|for)\\s+(.+?)(?:\\s+(?:about|regarding|saying(?:\\s+that)?)\\s+(.+))?$')))){
    var who = docCustomer(m[1]).one, name = who ? who.name : m[1].replace(/\b\w/g, function(x){ return x.toUpperCase(); }), topic = (m[2] || '').trim();
    var ask = topic ? 'Write a short, polite business letter to ' + name + ' from ' + senderIdentity().name + ' about: ' + topic.slice(0, 500) + '. Give only the letter. Do not invent amounts or dates.' : '';
    return { text:'Open a letter to ' + name + (topic ? ' about ' + topic : '') + '?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ openLetterSheet('Letter to ' + name, docLetterTemplate('letter', name, who, topic), ask); }, 250); }, 300);
      return 'Opening the letter.';
    } };
  }
  if((m = t.match(re('(notice|announcement|memo|policy)\\s+(?:to\\s+(.+?)\\s+)?(?:about|regarding|on|saying(?:\\s+that)?)\\s+(.+)$')))){
    var kind2 = m[1].toLowerCase(), to2 = (m[2] || '').trim(), topic2 = m[3].trim(), title2 = kind2.charAt(0).toUpperCase() + kind2.slice(1);
    var ask2 = 'Write a short, clear ' + kind2 + ' from ' + senderIdentity().name + (to2 ? ' to ' + to2 : '') + ' about: ' + topic2.slice(0, 500) + '. Give only the ' + kind2 + '. Do not invent amounts, dates or rules.';
    return { text:'Open a ' + kind2 + (to2 ? ' to ' + to2 : '') + ' about ' + topic2 + '?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ openLetterSheet(title2, docNoticeTemplate(kind2, to2, topic2), ask2); }, 250); }, 300);
      return 'Opening the ' + kind2 + '.';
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
  ['(document )?template|font', 'Document template', function(){ docShowSetting('Document template'); }],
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
  ['Make a quote', 'make a quote'], ['Import my stock', 'import my stock'], ['Demo stock', 'add 100 demo products'], ['Add an expense', 'add expense ', true], ['Refund a sale', 'how do i do a refund'], ['Team', 'take me to team']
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
function docPreview(doc, label){
  try{ if(localStorage.getItem('pesaNoPreview')) return Promise.resolve(true); }catch(e){}
  if(!doc || !doc.__cap) return Promise.resolve(true);
  return new Promise(function(resolve){
    var back = document.createElement('div'), url = '', done = false;
    back.id = 'pvBack'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', tr('Preview'));
    back.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:9998;background:#0B1F18;display:flex;flex-direction:column;';
    back.innerHTML = '<div style="padding:10px 14px;color:#fff;font-weight:800;">' + esc(tr('Preview')) + '</div>' +
      '<div id="pvBody" style="flex:1;overflow:auto;padding:0 10px;text-align:center;color:#CDEFE0;">' + esc(tr('Preparing the preview')) + '</div>' +
      '<div style="display:flex;gap:10px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));"><button type="button" class="btn btn-ghost" id="pvNo" style="flex:1;color:#fff;background:transparent;border:1px solid #6FBFA2;">' + esc(tr('Close')) + '</button><button type="button" class="btn btn-primary" id="pvGo" style="flex:2;">' + esc(tr(label)) + '</button></div>';
    document.body.appendChild(back);
    function finish(v){ if(done) return; done = true; document.removeEventListener('keydown', onKey, true); if(url) URL.revokeObjectURL(url); back.remove(); resolve(v); }
    function onKey(e){ if(e.key === 'Escape'){ e.stopPropagation(); finish(false); } }
    document.addEventListener('keydown', onKey, true);
    back.querySelector('#pvNo').addEventListener('click', function(){ finish(false); });
    back.querySelector('#pvGo').addEventListener('click', function(){ finish(true); });
    var body = back.querySelector('#pvBody');
    function failed(){ if(!done) body.textContent = tr('The preview could not be drawn. You can still carry on.'); }
    xpPicture(doc, 'png').then(function(blob){
      if(done) return; if(!blob) return failed();
      url = URL.createObjectURL(blob);
      body.innerHTML = '<img id="pvImg" alt="" style="width:100%;max-width:760px;height:auto;background:#fff;">';
      body.firstChild.src = url;
    }, failed);
  });
}
