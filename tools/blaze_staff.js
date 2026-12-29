/* ============================== PESA: BLAZE FOR EVERY EMPLOYEE ==============================
 * Owner, 2026-12-29: "Let cashiers ask" and "all users are allowed to ejoy the service of the ai assistance".
 * Everybody who works in the shop can ask Blaze in Pesa Chat, and from the button on their own dashboard. He answers with what the owner or a
 * manager taught him, prices and stock, sums, how to work with Pesa, and the person's OWN sales and hours. The shop's money, other people's records
 * and all changes stay with the people who may see them: nothing here goes through the owner's rules (docSmartParse). Spec: tests/specs/staffblaze_t.js */
function bsOn(){ var s = State.session; return !!(s && s.role && s.role !== 'pending' && isRestricted() && agentOn()); }
function bsRole(){ return (State.session || {}).role || ''; }
function bsSells(){ return bsRole() === 'cashier'; }
function bsChips(){ var r = bsRole(); return r === 'cashier' ? ['My sales today', 'How do I give a discount?', 'What is running low?', 'My hours'] : r === 'stockclerk' ? ['What is running low?', 'Open stock', 'My hours'] : ['Open my dashboard', 'My hours', 'My leave']; }
/* what this person may open, and nothing else */
function bsPages(){
  var r = bsRole(), go = function(k){ return function(){ closeModal(); setTab(k); }; }, L = [
    [/\b(?:my )?(?:leave|attendance|verlof|urlaub)\b/, 'My leave and attendance', function(){ closeModal(); openMyHr(); }],
    [/\bmy (?:profile|details)\b|\bmy profiel\b/, 'My profile', function(){ closeModal(); openMyProfileSheet(); }],
    [/\bmessages?\b|\bboodskappe\b/, 'Messages', function(){ pcOpen(null); }]];
  if(r === 'cashier') L.push([/\b(?:sell|sale|sales screen|point of sale|verkoop)\b/, 'Sell', go('sell')], [/\b(?:till|kasregister|kasse)\b/, 'Till', go('till')], [/\bwork report\b/, 'Work report', function(){ closeModal(); openWorkReportSheet(); }]);
  if(r === 'stockclerk') L.push([/\b(?:wastage|waste|broken|damaged|expired)\b/, 'Record wastage', function(){ closeModal(); openWastageSheet(); }], [/\b(?:stock|products?|voorraad|bestand)\b/, 'Stock', go('stock')]);
  if(r === 'hr') L.push([/\b(?:dashboard|hr|staff|employees?|who is at work|working)\b/, 'HR dashboard', function(){ closeModal(); openHrDept(); }]);
  if(r === 'finance') L.push([/\b(?:dashboard|finance|profit|sales|expenses|money|owes?|cash)\b/, 'Finance dashboard', function(){ closeModal(); openFinanceDept(); }]);
  if(r === 'accountant') L.push([/\b(?:dashboard|accounts?|accounting|profit|sales|expenses|money|owes?|vat|balance)\b/, 'Accounting dashboard', function(){ closeModal(); openAccountantSheet(); }]);
  L.push([/\b(?:my )?dashboard\b/, 'Dashboard', go('me')]); return L;
}
function bsHours(){
  var id = State.session.userId, now = Date.now(), sum = function(days){ var d = new Date(); d.setHours(0, 0, 0, 0); var from = d.getTime() - (days - 1) * 864e5; return (State.clockLogs || []).filter(function(l){ return l.userId === id && new Date(l.inAt).getTime() >= from; }).reduce(function(a, l){ return a + Math.max(0, (l.outAt ? new Date(l.outAt).getTime() : now) - new Date(l.inAt).getTime()); }, 0) / 36e5; };
  var o = clockOpenLog(id), f = function(n){ return Math.round(n * 10) / 10 + ' ' + tr('hours'); };
  return (o ? tr('You are clocked in since') + ' ' + new Date(o.inAt).toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }) + '.' : tr('You are not clocked in right now.')) + '\n' + tr('Today') + ': ' + f(sum(1)) + '\n' + tr('Last 7 days') + ': ' + f(sum(7));
}
function bsSales(q){
  var n = State.session.name, back = /yesterday|gister|gestern/.test(q) ? 1 : 0, week = /week|woche/.test(q), t0 = new Date(); t0.setHours(0, 0, 0, 0); t0 = t0.getTime();
  var l = (State.sales || []).filter(function(s){ if(s.cashierName !== n) return false; var d = todayKey(new Date(s.createdAt)); return week ? new Date(s.createdAt).getTime() >= t0 - 6 * 864e5 : d === todayKey(new Date(Date.now() - back * 864e5)); });
  return tr(week ? 'Your sales in the last 7 days:' : back ? 'Your sales yesterday:' : 'Your sales today:') + ' ' + l.length + ', ' + fmtMoney(posSum(l)) + '.';
}
/* an answer the owner or a manager taught him. A taught sentence that means a job is never run for staff, it only helps to read the question */
function bsTaught(q, near){ return tcFind(q, near); }
function bsAnswer(raw){
  var text = String(raw || '').trim(), q = tcKey(text), x = bsTaught(text, false), m, l, i, say = function(t, run, use){ return { text:t, use:!!use, run:run || null }; };
  if(x && x.a) return say(x.a, null, true); if(x && x.m){ text = x.m; q = tcKey(text); }
  if(!q) return say(tr('Type your question.'));
  if(/^(?:hi|hello|hey|hallo|good (?:morning|afternoon|evening|day)|goeie(?:m\u00f4re|middag|naand)|guten (?:morgen|tag|abend)|are you there|is jy daar|bist du da)(?: blaze)?$/.test(q)) return say(tr('Hello') + ' ' + String(State.session.name || '').split(' ')[0] + '. ' + tr('I am here. What do you need?'));
  if(/^(?:thanks?|thank you|dankie|danke)(?: blaze| very much)?$/.test(q)) return say(tr('You are welcome.'));
  if(/^(?:help|help me|what can you do|what can i ask|wat kan jy doen|hulp|hilfe|was kannst du)$/.test(q)) return say(tr('You can ask me:') + '\n' + bsChips().map(function(c){ return tr(c); }).concat([tr('The price or stock of a product'), tr('What your manager taught me about this shop')]).join('\n'));
  if(/\bmy (?:hours|shift)\b|\bmy ure\b|\bmeine stunden\b|\bam i clocked in\b|\bhow (?:long|many hours) (?:have|did) i work/.test(q)) return say(bsHours());
  if(/^(?:how do i |where do i |i want to )?clock (?:me )?(?:in|out)$|^klok (?:my )?(?:in|uit)$/.test(q)) return say(tr('The clock button is on your dashboard. I am opening it.'), function(){ closeModal(); setTab('me'); });
  if(bsSells() && /\bmy sales\b|\bhow much (?:did|have) i (?:sell|sold)\b|\bmy verkope\b|\bhoeveel het ek (?:vandag |gister )?verkoop\b|\bmeine verk\u00e4ufe\b|\bwie viel habe ich (?:heute |gestern )?verkauft\b/.test(q)) return say(bsSales(q));
  if(/\b(?:running low|low (?:on|in) stock|out of stock|what is low|wat is min|wat raak op|was geht aus)\b/.test(q) && !/^(?:hr|finance|accountant)$/.test(bsRole())){ l = (State.products || []).filter(function(p){ return p.stockQty != null && p.stockQty <= (p.lowStock != null ? p.lowStock : State.settings.lowStockDefault); }).sort(function(a, b){ return a.stockQty - b.stockQty; }); return say(l.length ? tr('Running low') + ':\n' + l.slice(0, 10).map(function(p){ return p.name + ': ' + (p.stockQty <= 0 ? tr('Out') : p.stockQty); }).join('\n') : tr('Nothing is running low.')); }
  // sums are read from the words as typed: 2.5 keeps its point, 1,000 is a thousand
  var n = text.toLowerCase().replace(/^(?:what is|what's|how much is|wat is|was ist)\s+/, '').replace(/n\$\s*/g, '').replace(/[?=\s]+$/, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.').replace(/\u00d7/g, 'x').replace(/\u00f7/g, '/');
  if(/^[\d\s.+*x\/()-]+$/.test(n) && /\d\s*[+*x\/-]\s*\(?\d/.test(n)){ try{ return say(n + ' = ' + Math.round(aiCalc(n) * 100) / 100); }catch(e){} }
  if((m = n.match(/^(?:the )?change (?:for|on) (\d+(?:\.\d+)?) (?:from|out of) (\d+(?:\.\d+)?)$/))) return say(+m[2] >= +m[1] ? tr('Change') + ': ' + fmtMoney(m[2] - m[1]) : tr('Still to pay') + ': ' + fmtMoney(m[1] - m[2]));
  // how to work with Pesa. The last receipt of the shop may be somebody else's sale, so he says where to find your own
  if(bsSells()){
    var d = bdDaily(text, true);
    if(d && d.id === 'receipt') return say(tr('Open My records, tap your sale, then print or send the receipt.'), function(){ closeModal(); setTab('records'); });
    if(d && d.id !== 'help' && (d = bdDaily(text))) return say([d.text].concat(d.lines || []).join('\n'), d.run);
  }
  var act = /^(?:please )?(?:add|change|set|delete|remove|update|reduce|increase|record|refund|void|make|create|send|order|verander|voeg|stel)\b/.test(q);
  if(act) return say(tr('I cannot change records for you here. Please ask your manager, or do it on your own page.'));
  if((l = pcAnswer(text))) return say(l, null, true);
  if(/^(?:please )?(?:open|show(?: me)?|go to|take me to|maak oop|\u00f6ffne)\b|^my (?:leave|profile|attendance|dashboard)$|\bleave\b/.test(q)){ var P = bsPages(); for(i = 0; i < P.length; i++) if(P[i][0].test(q)) return say(tr('Opening') + ' ' + tr(P[i][1]) + '.', P[i][2]); }
  if(/\b(?:profit|wins|gewinn|turnover|takings|expenses?|uitgawes|ausgaben|owes?|owing|skuld|debtors?|salary|salaries|wages|lone|payroll|cost price|vat|bank balance|total sales|sales (?:today|this|last|of)|(?:did|do) we (?:sell|make)|who (?:worked|is working|is at work))\b/.test(q)){
    if(roleDesk(bsRole())){ var D = bsPages().filter(function(p){ return / dashboard$/.test(p[1]) && p[0].test(q); })[0]; if(D) return say(tr('That is on your own dashboard. I am opening it.'), D[2]); }
    return say(tr('Only the owner or a manager can see that.'));
  }
  var pr = pcProducts(text);
  if(pr.length) return say(pr.map(function(p){ return p.name + ': ' + (roleDesk(bsRole()) ? '' : fmtMoney(p.sellPrice) + ', ') + pcStockText(p); }).join('\n'), null, true);
  x = bsTaught(text, true); if(x && x.a) return say(x.a, null, true);
  var f = null; try{ f = bfAnswer(text); }catch(e){} if(f && f.text) return say(f.text);
  return say(tr('I do not know that yet. Ask your manager to teach me, or type help to see what you can ask.'));
}
