/* Pesa Chat (owner, 2026-12-23: "make the message page like an upgraded WhatsApp feature, very unique and smart"). One chat for each person, the
   Whole team chat and Blaze. See docs/CHAT.md. Messages stay in the messages collection. A reaction, a vote and a task step are small records of
   their own (kind 'sig', one for each person and message), so two people answering at the same moment never overwrite each other. */
var PC = { conv:null, find:'', filter:'all', sel:null, bz:[], idx:null, idxOf:null, rate:1, ov:null, focus:null, more:80 };
var PC_BZ = 'pesa-ai', PC_TEAM = 'all';
function pcMe(){ return State.session ? State.session.userId : ''; }
function pcUser(id){ return (State.users || []).find(function(u){ return u.id === id; }) || null; }
function pcNew(id){ return (State.messages || []).find(function(m){ return m.id === id; }) || null; }
function pcPref(){ var p = {}; try{ p = JSON.parse(localStorage.getItem('pesa_chat_' + pcMe()) || '{}') || {}; }catch(e){} ['star', 'pin', 'draft', 'rem'].forEach(function(k){ if(!p[k] || typeof p[k] !== 'object') p[k] = {}; }); return p; }
function pcPrefSet(fn){ var p = pcPref(); fn(p); try{ localStorage.setItem('pesa_chat_' + pcMe(), JSON.stringify(p)); }catch(e){} return p; }
/* staff may always write to the owner and managers. Writing to each other and in the team chat is a switch for the owner. */
function pcStaffTalk(){ return !!(State.settings && State.settings.teamChat); }
function pcBoss(u){ return !!u && (u.role === 'owner' || u.role === 'manager'); }
function pcPeople(){ return (State.users || []).filter(function(u){ return u.id !== pcMe() && !u.pending && u.role !== 'pending' && u.active !== false && (isManagerOrOwner() || pcBoss(u) || pcStaffTalk()); }).sort(function(a, b){ return (pcBoss(b) - pcBoss(a)) || String(a.name).localeCompare(String(b.name)); }); }
function pcCanWrite(cid){ if(cid === PC_BZ) return true; if(cid === PC_TEAM) return isManagerOrOwner() || pcStaffTalk(); return pcPeople().some(function(u){ return u.id === cid; }) || (State.messages || []).some(function(m){ return m.fromId === cid && m.to === pcMe(); }) && !!pcUser(cid); }

/* ---- which messages belong where ---- */
function pcLater(m){ return !!m.sendAt && new Date(m.sendAt).getTime() > Date.now(); }
msgVisible = function(m, me){ return pcShown(m, me); };
function pcConvOf(m){ var me = pcMe(); if(m.to === 'all') return PC_TEAM; return m.fromId === me ? m.to : m.fromId; }
function pcShown(m, who){ var me = who || pcMe(); if(m.kind === 'sig' || (m.hiddenBy && m.hiddenBy[me]) || (pcLater(m) && m.fromId !== me)) return false; return m.to === 'all' || m.to === me || m.fromId === me; }
function pcName(cid){ if(cid === PC_TEAM) return tr('Whole team'); if(cid === PC_BZ) return 'Blaze AI Assistant'; var u = pcUser(cid); if(u) return u.name; var m = (State.messages || []).find(function(x){ return x.fromId === cid || x.to === cid; }); return m ? (m.fromId === cid ? m.fromName : m.toName) || tr('Someone') : tr('Someone'); }
function pcConvs(){
  var me = pcMe(), by = {}, pins = pcPref().pin;
  (State.messages || []).forEach(function(m){ if(!pcShown(m)) return; var c = pcConvOf(m); if(!c) return; (by[c] = by[c] || []).push(m); });
  if(!by[PC_TEAM] && staffList().length) by[PC_TEAM] = [];
  if(isManagerOrOwner() && !by[PC_BZ]) by[PC_BZ] = [];
  return Object.keys(by).map(function(c){
    var l = by[c].sort(function(a, b){ return tms(a.createdAt) - tms(b.createdAt); }), last = l[l.length - 1] || null;
    return { id:c, name:pcName(c), items:l, last:last, pin:!!pins[c], unread:l.filter(function(m){ return m.fromId !== me && !(m.readBy && m.readBy[me]); }).length };
  }).sort(function(a, b){ return (b.pin - a.pin) || ((b.last ? tms(b.last.createdAt) : 0) - (a.last ? tms(a.last.createdAt) : 0)) || (a.id === PC_TEAM ? -1 : 1); });
}
/* ---- small records: reactions, votes, task steps ---- */
function pcSigs(){ var by = {}; (State.messages || []).forEach(function(s){ if(s.kind === 'sig' && s.val !== '') (by[s.ref] = by[s.ref] || []).push(s); }); return by; }
function pcSig(type, m, val){
  var me = pcMe(), id = 'sg-' + type + '-' + m.id + '-' + me, to = m.to === 'all' ? 'all' : (m.fromId === me ? m.to : m.fromId);
  var d = { kind:'sig', sig:type, ref:m.id, val:val, to:to, toName:'', fromId:me, fromName:State.session.name, urgent:false, title:'', body:'', readBy:{}, createdAt:new Date().toISOString() };
  refs.messages.doc(id).set(d); State.messages = State.messages.filter(function(x){ return x.id !== id; }).concat([Object.assign({ id:id }, d)]); syncNowSafe(); pcRepaint();
}
function pcOf(sigs, type){ return (sigs || []).filter(function(s){ return s.sig === type; }); }
/* ---- tasks. An instruction is a task too. ---- */
function pcIsTask(m){ return !!m.task || m.kind === 'instruction'; }
function pcTaskFor(m){ if(m.to === 'all') return staffList().filter(function(u){ return u.active !== false && u.id !== m.fromId; }).map(function(u){ return u.id; }); return [m.to]; }
function pcTaskState(m, sigs){
  var who = pcTaskFor(m), s = pcOf(sigs, 'task'), done = s.filter(function(x){ return x.val === 'done' && who.indexOf(x.fromId) > -1; }), mine = s.find(function(x){ return x.fromId === pcMe(); });
  return { who:who, done:done, start:s.filter(function(x){ return x.val === 'start'; }), help:s.filter(function(x){ return x.val === 'help'; }), mine:mine ? mine.val : '', all:who.length > 0 && done.length >= who.length, late:!!(m.task && m.task.due && new Date(m.task.due).getTime() < Date.now() && done.length < who.length) };
}
function pcForMe(m){ return m.fromId !== pcMe() && pcTaskFor(m).indexOf(pcMe()) > -1; }
function pcTodo(){
  var sig = pcSigs(), me = pcMe(), out = { mine:[], given:[], ask:[], unread:0, urgent:[] };
  pcConvs().forEach(function(c){
    out.unread += c.unread;
    c.items.forEach(function(m){
      if(m.urgent && m.fromId !== me && !(m.readBy && m.readBy[me])) out.urgent.push(m);
      if(!pcIsTask(m)) return; var t = pcTaskState(m, sig[m.id]);
      if(pcForMe(m) && t.mine !== 'done' && (m.task || Date.now() - tms(m.createdAt) < 14 * 86400000)) out.mine.push(m);
      if(m.fromId === me && !pcLater(m) && !t.all && (t.late || t.help.length)) out.given.push(m);
    });
    if(c.id !== PC_BZ && c.id !== PC_TEAM && c.last && c.last.fromId !== me && /\?/.test(c.last.body || '')) out.ask.push(c.last);
  });
  return out;
}
/* ---- reading the words: products, times, questions ---- */
var PC_STOP = /^(?:the|and|for|with|een|die|van|vir|per|pack|each|small|large|\d+(?:[.,]\d+)?(?:ml|l|g|kg|s|cm|pk)?)$/;
function pcWords(t){ return String(t || '').toLowerCase().replace(/[^a-z0-9.\u00c0-\u024f]+/g, ' ').trim().split(' ').map(function(w){ return w.replace(/^\.+|\.+$/g, ''); }).filter(Boolean); }
function pcStem(w){ return w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
/** Products named in a message, the closest first (at most 3). The word list is made once for each change of the stock, so 30,000 products stay quick. */
function pcProducts(text){
  if(PC.idxOf !== State.products){
    PC.idx = {}; PC.idxOf = State.products;
    (State.products || []).forEach(function(p){ if(!p || !p.name || isMockId(p.id)) return; var all = pcWords(p.name), key = all.filter(function(w){ return !PC_STOP.test(w); }).map(pcStem); if(!key.length) return; (PC.idx[key[0]] = PC.idx[key[0]] || []).push({ p:p, key:key, size:all.filter(function(w){ return /^\d/.test(w); }) }); });
  }
  var ws = pcWords(text), have = {}, hit = [], seen = {}; ws.forEach(function(w){ have[w] = 1; have[pcStem(w)] = 1; });
  Object.keys(have).forEach(function(w){ if(w.length < 3) return; var l = Object.prototype.hasOwnProperty.call(PC.idx, w) ? PC.idx[w] : []; for(var i = 0; i < l.length && i < 400; i++){ var x = l[i]; if(seen[x.p.id] || !x.key.every(function(k){ return have[k]; })) continue; seen[x.p.id] = 1; hit.push({ p:x.p, n:x.key.length * 10 + x.size.filter(function(s){ return have[s]; }).length * 5 }); } });
  hit.sort(function(a, b){ return b.n - a.n || String(a.p.name).localeCompare(String(b.p.name)); });
  return hit.filter(function(h){ return h.n >= hit[0].n - 4; }).slice(0, 3).map(function(h){ return h.p; });
}
function pcFree(p){ if(p.stockQty == null) return null; var h = 0; try{ h = shopHeldQty(p.id); }catch(e){} return Math.max(0, Math.round((Number(p.stockQty) - h) * 1000) / 1000); }
function pcStockText(p){ var n = pcFree(p); return n == null ? tr('stock is not counted') : n <= 0 ? tr('out of stock') : n + ' ' + (p.unit ? p.unit + ' ' : '') + tr('left'); }
var PC_ASKS = /\b(how many|how much|do we (?:still )?have|have we got|is there|are there|any .* left|in stock|stock of|what(?:'s| is) the price|price of|cost of|hoeveel|het ons|prys|voorraad)\b/i;
/** An answer from the shop's own stock and prices, or '' when the message is not such a question */
function pcAnswer(text){
  if(!PC_ASKS.test(text)) return ''; var l = pcProducts(text); if(!l.length) return '';
  var price = /price|cost|prys|how much (?:is|are|does|for)\b/i.test(text);
  return l.map(function(p){ var v = 0; try{ v = pwrShelfPrice(p); }catch(e){ v = Number(p.sellPrice) || 0; } return p.name + ': ' + (price ? fmtMoney(v) + ', ' : '') + pcStockText(p); }).join('\n');
}
var PC_WD = [['sunday', 'sondag'], ['monday', 'maandag'], ['tuesday', 'dinsdag'], ['wednesday', 'woensdag'], ['thursday', 'donderdag'], ['friday', 'vrydag'], ['saturday', 'saterdag']];
/** A day or time named in a message (by 17:00, at 5pm, tomorrow, before Friday), as a Date in the future, or null */
function pcWhen(text, now){
  var t = String(text || '').toLowerCase(), d = new Date(now || Date.now()), day = null, h = null, mi = 0, m, base = new Date(d);
  if(/\b(tomorrow|m[oô]re)\b/.test(t)) day = 1; else if(/\b(today|tonight|vandag|vanaand)\b/.test(t)) day = 0;
  else PC_WD.forEach(function(w, i){ if(day == null && new RegExp('\\b(?:' + w.join('|') + ')\\b').test(t)) day = ((i - d.getDay() + 7) % 7) || 7; });
  if((m = /\b(?:at|by|before|around|om|teen|voor)?\s*([01]?\d|2[0-3])[:h]([0-5]\d)\b/.exec(t))){ h = +m[1]; mi = +m[2]; if(/^\s*pm/.test(t.slice(m.index + m[0].length)) && h < 12) h += 12; }
  else if((m = /\b(1[0-2]|[1-9])\s*(am|pm)\b/.exec(t))) h = (+m[1] % 12) + (m[2] === 'pm' ? 12 : 0);
  if(day == null && h == null) return null;
  base.setDate(base.getDate() + (day || 0)); base.setHours(h == null ? 17 : h, mi, 0, 0);
  if(base.getTime() <= d.getTime()){ if(day == null) base.setDate(base.getDate() + 1); else if(h == null) base.setHours(23, 59, 0, 0); else return null; }
  return base;
}
var PC_DO = /\b(please|pls|must|make sure|remember to|don'?t forget|need you to|can you|could you|asseblief|moet|onthou|count|clean|check|order|pack|bring|call|phone|deliver|refill)\b/i;
function pcIso(d){ return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
function pcWhenText(v){ var d = new Date(v); return msgDayLabel(d.toISOString()) + ' ' + d.toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }); }
/** Short answers that fit the last message */
function pcReplies(m){
  if(!m) return []; var b = m.body || '', a = pcAnswer(b), out = []; if(a) out.push(a);
  if(m.poll || m.card) return out;
  if(pcIsTask(m)) return out;
  if(/\b(thank|thanks|dankie|great work|well done)\b/i.test(b)) return out.concat(['You are welcome 🙏']);
  if(!a && /\?\s*$|\b(can|could|will|would|are|is|do|did|have) you\b|\bkan jy\b/i.test(b)) return out.concat(['Yes 👍', 'No, sorry', 'I will check']);
  if(a) return out.concat(['I will check']);
  return out.concat(isManagerOrOwner() ? ['Thank you 👍', 'Noted'] : ['Understood 👍', 'Done ✅', 'On it', 'I need help']);
}
/* ---- what a message looks like in one line ---- */
var pcPrev = msgPreview;
msgPreview = function(m){
  if(m.poll) return '📊 ' + (m.poll.q || ''); if(m.card) return pcCardIcon(m.card) + ' ' + (m.body || pcCardName(m.card)); if(m.task) return '☑️ ' + (m.body || tr('Task')); return pcPrev(m);
};
function pcCardIcon(c){ return { product:'📦', sale:'🧾', cust:'👤', today:'💰', low:'⚠️' }[c.t] || '📎'; }
function pcCardName(c){ return c.t === 'today' ? tr('Sales so far') : c.t === 'low' ? tr('Low stock list') : c.name || c.no || ''; }
function pcRich(s){ return esc(s).replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!?])/g, '$1<b>$2</b>').replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,!?])/g, '$1<i>$2</i>').replace(/(^|\s)(@[A-Za-z][\w]*)/g, '$1<span class="mv-c-at">$2</span>'); }
/* live cards: what they show is read from the shop's records when the chat is drawn, so stock is always today's */
function pcCardHtml(m){
  var c = m.card, p, h = '', act = '';
  if(c.t === 'product'){
    p = (State.products || []).find(function(x){ return x.id === c.id; }); if(!p) return '<div class="mv-c-card"><b>' + esc(c.name) + '</b><small>' + tr('No longer in stock list') + '</small></div>';
    var n = pcFree(p), pr = Number(p.sellPrice) || 0; try{ pr = pwrShelfPrice(p); }catch(e){}
    if(secRoleNow() !== 'stockclerk' && (n == null || n > 0) && pr > 0) act = '<button type="button" data-cact="sell" data-cid="' + esc(p.id) + '">' + tr('Put in the cart') + '</button>';
    if(isManagerOrOwner()) act += '<button type="button" data-cact="edit" data-cid="' + esc(p.id) + '">' + tr('Open product') + '</button>';
    h = (safeImg(p.pic) ? '<img src="' + esc(safeImg(p.pic)) + '" alt="">' : '<span class="mv-c-ci">📦</span>') + '<div><b>' + esc(p.name) + '</b><span class="mv-c-big">' + fmtMoney(pr) + '</span><small class="' + (n != null && n <= 0 ? 'out' : '') + '"><i class="mv-c-live"></i>' + tr('Live') + ': ' + esc(pcStockText(p)) + '</small></div>';
  } else if(c.t === 'sale'){
    var s = (State.sales || []).find(function(x){ return x.id === c.id; }); h = '<span class="mv-c-ci">🧾</span><div><b>' + esc(c.no || tr('Receipt')) + '</b><span class="mv-c-big">' + fmtMoney(c.total) + '</span><small>' + esc(fmtDateTime(c.at)) + (s && saleRefunds(s.id).length ? ' · ' + tr('refunded') : '') + '</small></div>';
    if(s && (isManagerOrOwner() || s.cashierName === State.session.name)) act = '<button type="button" data-cact="sale" data-cid="' + esc(c.id) + '">' + tr('Open receipt') + '</button>';
  } else if(c.t === 'cust'){
    var u = (State.customers || []).find(function(x){ return x.id === c.id; }); h = '<span class="mv-c-ci">👤</span><div><b>' + esc(c.name) + '</b>' + (u && isManagerOrOwner() ? '<span class="mv-c-big">' + tr('Owes') + ' ' + fmtMoney(u.balance || 0) + '</span>' : '') + '<small>' + esc(u && u.phone || '') + '</small></div>';
  } else if(c.t === 'today') h = '<span class="mv-c-ci">💰</span><div><b>' + tr('Sales so far') + '</b><span class="mv-c-big">' + fmtMoney(c.total) + '</span><small>' + c.n + ' ' + tr('sales') + ' · ' + esc(fmtDateTime(c.at)) + '</small></div>';
  else if(c.t === 'low'){
    var rows = (c.ids || []).map(function(id){ return (State.products || []).find(function(x){ return x.id === id; }); }).filter(Boolean);
    return '<div class="mv-c-card list"><b>⚠️ ' + tr('Low stock list') + '</b>' + rows.map(function(x){ var ok = pcFree(x) > lowOf(x); return '<div class="ln"><span>' + (ok ? '✅ ' : '') + esc(x.name) + '</span><em>' + esc(pcStockText(x)) + '</em></div>'; }).join('') + '<small><i class="mv-c-live"></i>' + tr('Live') + '</small></div>';
  }
  return '<div class="mv-c-card">' + h + '</div>' + (act ? '<div class="mv-c-act">' + act + '</div>' : '');
}
function lowOf(p){ return p.lowStock != null ? Number(p.lowStock) : Number(State.settings.lowStockDefault || 0); }
function pcTaskHtml(m, sigs){
  var t = pcTaskState(m, sigs), nm = function(l){ return l.map(function(x){ return x.fromName; }).join(', '); }, one = t.who.length === 1;
  var st = t.all ? '✅ ' + tr('Done') : t.help.length ? '🆘 ' + esc(nm(t.help)) + ' ' + tr('needs help') : t.start.length && one ? '⏳ ' + tr('Busy with it') : one ? tr('Not started') : t.done.length + ' ' + tr('of') + ' ' + t.who.length + ' ' + tr('done');
  var pct = t.who.length ? Math.round(t.done.length / t.who.length * 100) : 0;
  return '<div class="mv-c-task' + (t.all ? ' ok' : t.late ? ' late' : '') + '"><div class="hd"><b>☑️ ' + tr('Task') + '</b><span>' + (m.task && m.task.due ? (t.late ? '⚠ ' + tr('Late') + ' · ' : tr('Due') + ' ') + esc(pcWhenText(m.task.due)) : '') + '</span></div>' + (one ? '' : '<div class="mv-c-pb"><i style="width:' + pct + '%"></i></div>') + '<div class="st">' + st + (!one && t.done.length ? ': ' + esc(nm(t.done)) : '') + '</div>' +
    (pcForMe(m) ? (t.mine === 'done' ? '<div class="mv-c-act"><button type="button" data-task="start" data-mid="' + m.id + '">' + tr('Not done after all') + '</button></div>' : '<div class="mv-c-act">' + (t.mine === 'start' ? '' : '<button type="button" data-task="start" data-mid="' + m.id + '">' + tr('On it') + '</button>') + '<button type="button" class="go" data-task="done" data-mid="' + m.id + '">' + tr('Done') + ' ✅</button>' + (t.mine === 'help' ? '' : '<button type="button" data-task="help" data-mid="' + m.id + '">' + tr('I need help') + '</button>') + '</div>') : '') + '</div>';
}
function pcPollHtml(m, sigs){
  var v = pcOf(sigs, 'vote'), mine = v.find(function(x){ return x.fromId === pcMe(); }), tot = v.length;
  return '<div class="mv-c-poll"><b>📊 ' + esc(m.poll.q) + '</b>' + (m.poll.o || []).map(function(o, i){ var w = v.filter(function(x){ return String(x.val) === String(i); }), on = mine && String(mine.val) === String(i); return '<button type="button" data-vote="' + i + '" data-mid="' + m.id + '" class="' + (on ? 'on' : '') + '"><i style="width:' + (tot ? Math.round(w.length / tot * 100) : 0) + '%"></i><span>' + (on ? '● ' : '○ ') + esc(o) + '</span><em>' + w.length + '</em></button>' + (w.length ? '<small>' + esc(w.map(function(x){ return x.fromName; }).join(', ')) + '</small>' : ''); }).join('') + '<small>' + tot + ' ' + tr(tot === 1 ? 'vote' : 'votes') + '</small></div>';
}

/* ================= the page ================= */
var PC_CSS = '<style id="mvChatCss">' +
'.sheet.mv-full.mv-c-sheet{width:min(1120px,96vw);max-width:none}.mv-c-wrap{flex:1;min-height:0;display:flex}.mv-c-wrap>.mv-thread{min-width:0}.mv-c-wrap #mvInbox{flex:1}.mv-c-wrap #mvThread{flex:1;display:none}.mv-c-wrap.open #mvThread{display:flex}.mv-c-wrap.open #mvInbox{display:none}' +
'@media(min-width:900px){.mv-c-wrap #mvInbox,.mv-c-wrap.open #mvInbox{display:flex;flex:0 0 370px;border-right:1px solid rgba(242,194,90,.35)}.mv-c-wrap #mvThread{display:flex}.mv-c-wrap.open #mvBack{display:none}.mv-c-wrap .mv-bar{border-radius:0}}@media(max-width:899px){.sheet.mv-full.mv-c-sheet{width:100%}}' +
'.mv-c-find{flex:none;padding:10px 12px 6px;background:#06291F}.mv-c-find input{width:100%;box-sizing:border-box;border-radius:999px;border:1px solid rgba(150,255,214,.28);background:#0A3A2B;color:#EAFBF3;padding:10px 16px;font:inherit;font-size:15px}.mv-c-tabs{flex:none;display:flex;gap:7px;overflow-x:auto;padding:4px 12px 10px;background:#06291F;scrollbar-width:none}.mv-c-tabs button{flex:none;border:1px solid rgba(150,255,214,.28);background:transparent;color:#CFF3E3;border-radius:999px;padding:6px 13px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.mv-c-tabs button.on{background:#F2C25A;color:#1E1502;border-color:#F2C25A}' +
'.mv-c-sheet .mv-wall{background-color:#071F18}.mv-c-sheet .mv-list{gap:0!important;padding:0!important}.mv-c-sheet .mv-cardwrap{gap:0;border-bottom:1px solid rgba(150,255,214,.1)}.mv-c-sheet .mv-cardwrap .mv-tick{margin-left:12px}.mv-c-sheet .mv-wall .mv-card{border:0;border-radius:0;background:transparent;color:#EAFBF3;padding:12px 14px}.mv-c-sheet .mv-wall .mv-card.unread{background:rgba(38,190,130,.12)}.mv-c-sheet .mv-wall .mv-card.cur{background:rgba(242,194,90,.14)}.mv-c-sheet .mv-card:hover{transform:none;box-shadow:none}.mv-c-sheet .mv-time,.mv-c-sheet .mv-prev{color:#A9D9C5}.mv-c-sheet .mv-card.unread .mv-time{color:#F2C25A}.mv-c-sheet .mv-card.unread .mv-prev{color:#EAFBF3}.mv-c-sheet .mv-badge{background:#F2C25A;color:#1E1502}.mv-c-dr{color:#F2C25A;font-weight:700}' +
'.mv-c-brief{margin:10px 12px;padding:12px 14px;border-radius:16px;border:1px solid rgba(242,194,90,.5);background:linear-gradient(160deg,#0F4D39,#0A3326);color:#EAFBF3;font-size:13.5px;line-height:1.5}.mv-c-brief b{color:#F2C25A}.mv-c-brief button{display:block;width:100%;text-align:left;border:0;border-top:1px solid rgba(150,255,214,.14);background:transparent;color:#EAFBF3;font:inherit;padding:9px 0;cursor:pointer}' +
'.mv-c-sheet .mv-wall .mv-bub{background:#123C2F;color:#EAFBF3;position:relative;max-width:min(80%,520px);min-width:84px}.mv-c-sheet .mv-wall .mv-bub.me{background:#0D6B4E;color:#fff}.mv-c-sheet .mv-bub.hit{outline:2px solid #F2C25A}.mv-c-sheet .mv-bub.urg{border-left:4px solid #FF7A66}.mv-c-sheet .mv-who{color:#F2C25A;opacity:1}.mv-c-sheet .mv-day,.mv-c-sheet .mv-subject{background:#0F3B2D;color:#CFF3E3}.mv-c-more{position:absolute;top:2px;right:2px;border:0;background:transparent;color:inherit;opacity:.65;width:32px;height:28px;font-size:17px;line-height:1;cursor:pointer}.mv-c-sheet .mv-bub .mv-txt,.mv-c-sheet .mv-bub .mv-who{padding-right:22px}' +
'.mv-c-q{border-left:3px solid #F2C25A;background:rgba(0,0,0,.2);border-radius:8px;padding:5px 9px;margin:2px 22px 5px 0;font-size:12.5px;cursor:pointer;max-height:56px;overflow:hidden}.mv-c-q b{display:block;color:#F2C25A;font-size:12px}.mv-c-at{color:#F2C25A;font-weight:700}' +
'.mv-c-card{display:flex;gap:10px;align-items:center;background:rgba(0,0,0,.22);border-radius:12px;padding:9px 11px;margin:2px 22px 5px 0;min-width:190px}.mv-c-card img,.mv-c-ci{width:52px;height:52px;border-radius:10px;object-fit:contain;background:#fff;flex:none}.mv-c-ci{background:rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center;font-size:26px}.mv-c-card b{display:block;font-size:14px}.mv-c-big{display:block;font-size:17px;font-weight:800;color:#F2C25A}.mv-c-card small{font-size:12px;opacity:.92}.mv-c-card small.out{color:#FFB4A6}.mv-c-live{display:inline-block;width:7px;height:7px;border-radius:50%;background:#4BE39B;margin-right:5px}.mv-c-card.list{display:block}.mv-c-card .ln{display:flex;justify-content:space-between;gap:12px;font-size:13px;padding:3px 0}.mv-c-card .ln em{font-style:normal;font-weight:700}' +
'.mv-c-act{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 3px}.mv-c-act button{border:1px solid rgba(242,194,90,.6);background:rgba(0,0,0,.18);color:#FFF6DE;border-radius:999px;padding:7px 13px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.mv-c-act button.go{background:#F2C25A;color:#1E1502}' +
'.mv-c-task{margin:6px 0 2px;border-radius:12px;padding:8px 11px;background:rgba(0,0,0,.2);border:1px solid rgba(150,255,214,.2);font-size:13px;min-width:210px}.mv-c-task.ok{border-color:#4BE39B}.mv-c-task.late{border-color:#FF7A66}.mv-c-task .hd{display:flex;justify-content:space-between;gap:12px;font-size:12px}.mv-c-task .st{margin-top:4px}.mv-c-pb{height:6px;border-radius:6px;background:rgba(255,255,255,.16);margin-top:6px;overflow:hidden}.mv-c-pb i{display:block;height:100%;background:#4BE39B}' +
'.mv-c-poll{min-width:220px;margin:2px 0}.mv-c-poll>b{display:block;margin:0 22px 6px 0;font-size:14.5px}.mv-c-poll button{position:relative;display:flex;justify-content:space-between;gap:10px;width:100%;overflow:hidden;text-align:left;border:1px solid rgba(150,255,214,.3);background:rgba(0,0,0,.18);color:inherit;border-radius:10px;padding:9px 11px;margin-top:5px;font:inherit;font-size:13.5px;cursor:pointer}.mv-c-poll button.on{border-color:#F2C25A}.mv-c-poll button i{position:absolute;left:0;top:0;bottom:0;background:rgba(75,227,155,.25)}.mv-c-poll button span,.mv-c-poll button em{position:relative;font-style:normal}.mv-c-poll small{display:block;font-size:11.5px;opacity:.85;padding:2px 4px}' +
'.mv-c-re{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.mv-c-re button{border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.28);color:inherit;border-radius:999px;font-size:13px;padding:2px 8px;cursor:pointer}.mv-c-re button.on{border-color:#F2C25A}.mv-c-smart{display:flex;flex-wrap:wrap;gap:5px;margin:3px 0 2px 38px}.mv-c-smart button,.mv-c-sug button{border:1px solid rgba(242,194,90,.55);background:#0B3427;color:#FFF6DE;border-radius:999px;font:inherit;font-size:12.5px;font-weight:600;padding:6px 12px;cursor:pointer;text-align:left}' +
'.mv-c-sheet .mv-compose{background:#06291F;border-color:rgba(150,255,214,.18)}.mv-c-sheet .mv-pillin{background:#0D3D2E;border-color:rgba(150,255,214,.25)}.mv-c-sheet .mv-pillin textarea{color:#EAFBF3!important;background:transparent!important;border:0!important;box-shadow:none!important}.mv-c-sheet .mv-ibtn{color:#BFEBD6}.mv-c-sug{display:flex;gap:6px;overflow-x:auto;padding:0 0 8px;scrollbar-width:none}.mv-c-sug button{flex:none;max-width:260px;white-space:pre-line}.mv-c-sug button.sm{background:#F2C25A;color:#1E1502}.mv-c-tag{display:flex;align-items:center;gap:8px;background:#0F4031;border-left:3px solid #F2C25A;border-radius:10px;padding:7px 10px;margin-bottom:7px;font-size:13px;color:#EAFBF3}.mv-c-tag span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mv-c-tag button{border:0;background:transparent;color:inherit;font-size:19px;cursor:pointer;width:32px;height:28px}' +
'.mv-c-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:9px}.mv-c-grid button{border:1px solid rgba(150,255,214,.22);background:#0F4031;color:#EAFBF3;border-radius:14px;padding:10px 4px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.mv-c-grid button i{display:block;font-style:normal;font-size:22px;margin-bottom:3px}.mv-c-grid button i svg{width:22px;height:22px}.mv-c-grid button.on{border-color:#F2C25A;background:#4A3B10}' +
'.mv-c-pop{position:absolute;inset:0;z-index:20;background:rgba(2,16,12,.72);display:flex;align-items:flex-end;justify-content:center}.mv-c-pop>div{width:min(520px,100%);max-height:82%;overflow:auto;box-sizing:border-box;background:#0A3527;color:#EAFBF3;border:1px solid rgba(242,194,90,.55);border-radius:20px 20px 0 0;padding:16px}.mv-c-pop h3{margin:0 0 10px;font-size:18px;color:#F2C25A}.mv-c-pop .o{display:flex;align-items:center;gap:11px;width:100%;text-align:left;border:0;border-bottom:1px solid rgba(150,255,214,.12);background:transparent;color:inherit;font:inherit;font-size:15px;padding:11px 4px;cursor:pointer}.mv-c-pop .o small{display:block;opacity:.8;font-size:12.5px}.mv-c-pop .o .mv-av{width:38px;height:38px}.mv-c-pop input,.mv-c-pop textarea{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid rgba(150,255,214,.3);background:#0D4532;color:#EAFBF3;padding:11px 13px;font:inherit;font-size:15px;margin-bottom:8px}.mv-c-emos{display:flex;justify-content:space-between;margin-bottom:8px}.mv-c-emos button{border:0;background:rgba(255,255,255,.08);border-radius:50%;width:46px;height:46px;font-size:23px;cursor:pointer}@media(min-width:900px){.mv-c-pop{align-items:center}.mv-c-pop>div{border-radius:20px}}' +
'body:has(.mv-c-sheet) .ai-dock{display:none!important}.mv-c-sheet{position:relative}.mv-c-none{margin:auto;text-align:center;color:#A9D9C5;padding:30px;font-size:15px}.mv-c-sp{border:1px solid currentColor;background:transparent;color:inherit;border-radius:999px;font-size:11px;font-weight:800;padding:3px 7px;cursor:pointer}</style>';

function pcRepaint(){ try{ if(PC.ov && document.body.contains(PC.ov)){ pcPaintList(); if(_openThread && _openThread.paint) _openThread.paint(); } }catch(e){ console.warn(e); } }
function pcPop(title, html, wire){
  var sh = PC.ov.querySelector('.sheet'), o = sh.querySelector('.mv-c-pop'); if(o) o.remove();
  o = document.createElement('div'); o.className = 'mv-c-pop'; o.innerHTML = '<div role="dialog" aria-label="' + esc(title) + '"><h3>' + esc(title) + '</h3>' + html + '<button type="button" class="o" data-px>' + tr('Close') + '</button></div>';
  o.addEventListener('click', function(e){ if(e.target === o || e.target.hasAttribute('data-px')) o.remove(); }); sh.appendChild(o); if(wire) wire(o, function(){ o.remove(); }); return o;
}
/* a list to search in, for products, people, receipts and customers */
function pcPick(title, find, row, done){
  pcPop(title, '<input data-pq placeholder="' + tr('Search') + '" autocomplete="off"><div data-pl></div>', function(o, close){
    var q = o.querySelector('[data-pq]'), l = o.querySelector('[data-pl]'), cur = [];
    function paint(){ cur = find(q.value.trim().toLowerCase()).slice(0, 40); l.innerHTML = cur.length ? cur.map(function(x, i){ return '<button type="button" class="o" data-pi="' + i + '">' + row(x) + '</button>'; }).join('') : '<div style="padding:12px 4px;opacity:.8;">' + tr('No matches') + '</div>'; l.querySelectorAll('[data-pi]').forEach(function(b){ b.addEventListener('click', function(){ close(); done(cur[+b.getAttribute('data-pi')]); }); }); }
    q.addEventListener('input', paint); paint(); if(window.innerWidth >= 900) q.focus();
  });
}
function pcPersonRow(u){ return u.id === PC_TEAM ? msgAvatar(tr('Whole team'), 'all') + '<span>' + tr('Whole team') + '<small>' + staffList().filter(function(x){ return x.active !== false; }).length + ' ' + tr('people') + '</small></span>' : msgAvatar(u.name) + '<span>' + esc(u.name) + '<small>' + esc(u.jobTitle || tr(ROLE_LABELS[u.role] || u.role)) + '</small></span>'; }
function pcWho(title, done){ var l = (pcCanWrite(PC_TEAM) && staffList().length ? [{ id:PC_TEAM, name:tr('Whole team') }] : []).concat(pcPeople()); pcPick(title, function(q){ return l.filter(function(u){ return !q || String(u.name).toLowerCase().indexOf(q) > -1; }); }, pcPersonRow, done); }

function pcOpen(cid, focus){
  if(!State.session) return; PC.conv = cid || null; PC.focus = focus || null; PC.sel = null; PC.more = 80;
  if(!(PC.ov && document.body.contains(PC.ov) && PC.ov.querySelector('#mvInbox'))){
    PC.find = ''; PC.filter = 'all';
    PC.ov = openSheet(PC_CSS + '<div class="mv-c-wrap" data-noback><div id="mvInbox" class="mv-thread"></div><div id="mvThread" class="mv-thread"></div></div>');
    PC.ov.querySelector('.sheet').classList.add('mv-full', 'mv-c-sheet'); pcListShell();
  }
  PC.ov.querySelector('.mv-c-wrap').classList.toggle('open', !!PC.conv); pcPaintList();
  if(PC.conv) pcThread(PC.conv); else { _openThread = null; msgCleanup(); PC.ov.querySelector('#mvThread').innerHTML = '<div class="mv-wall"><div class="mv-chat"><div class="mv-c-none">💬<br>' + tr('Choose a chat to start') + '</div></div></div>'; }
}
openInboxSheet = function(){ if(PC.ov && !document.body.contains(PC.ov)) PC.ov = null; var c = window.innerWidth >= 900 ? pcConvs().find(function(x){ return !x.unread; }) : null; pcOpen(c ? c.id : null); };   /* on a computer a chat is always open, so the typing box is in view. Never one with unread messages, or they would count as read. */
/* a shop with no employees yet: say so, and offer the two things that can be done */
function pcAlone(){ return isManagerOrOwner() && !pcPeople().length; }
function pcAddStaff(){ closeModal(); openStaffSheet(null); }
openThreadSheet = function(id){ var m = pcNew(id); if(m) pcOpen(pcConvOf(m), m.id); };
openMessageSheet = openThreadSheet;

/* ---- the list of chats ---- */
function pcListShell(){
  var box = PC.ov.querySelector('#mvInbox'), boss = isManagerOrOwner();
  box.innerHTML = '<div class="mv-bar"><div class="mv-main"><h2>' + tr('Pesa Chat') + '</h2><div class="mv-sub" id="pcSub"></div></div><button type="button" class="mv-ib" id="pcBell" style="font-size:18px;" aria-label="' + tr('Phone alerts') + '">🔔</button><button type="button" class="mv-ib" id="mvSel" aria-label="' + tr('Select chats to delete') + '">' + ICONS.trash + '</button><button type="button" class="mv-ib" id="mvNew" aria-label="' + tr('New message') + '">+</button><button type="button" class="mv-ib" id="mvX" aria-label="' + tr('Close') + '">' + MV_IC.x + '</button></div>' +
    '<div class="mv-c-find"><input id="pcFind" type="search" autocomplete="off" placeholder="' + tr('Search people and messages') + '"></div><div class="mv-c-tabs" id="pcTabs"></div><div id="pcSelBar"></div><div class="mv-wall"><div class="mv-list" id="pcList"></div></div>' +
    (boss ? '<div class="mv-foot"><span>' + tr('Photos and voice notes use') + ' <b>' + msgMb(msgMediaBytes()) + '</b>. ' + tr('Keep them for') + '</span><select id="mvKeep"' + (isOwner() ? '' : ' disabled') + '>' + [30, 60, 90, 180, 0].map(function(d){ return '<option value="' + d + '"' + (msgMediaDays() === d ? ' selected' : '') + '>' + (d ? d + ' ' + tr('days') : tr('Always')) + '</option>'; }).join('') + '</select>' + (isOwner() ? '<label style="display:flex;gap:7px;align-items:center;width:100%;"><input type="checkbox" id="pcTalk" style="width:auto;"' + (pcStaffTalk() ? ' checked' : '') + '>' + tr('Staff can write to each other and in the team chat') + '</label>' : '') + '</div>' : '');
  box.querySelector('#mvX').addEventListener('click', closeModal); box.querySelector('#pcBell').addEventListener('click', function(){ closeModal(); pwrOpenAlerts(); });
  box.querySelector('#mvNew').addEventListener('click', function(){ if(pcAlone()){ pcPop(tr('New message'), '<div style="line-height:1.5;margin-bottom:8px;">' + tr('You have no employees in Pesa yet') + '</div><button type="button" class="o" data-a>➕ ' + tr('Add an employee') + '</button><button type="button" class="o" data-b>🤖 ' + tr('Ask Blaze') + '</button>', function(o, close){ o.querySelector('[data-a]').addEventListener('click', pcAddStaff); o.querySelector('[data-b]').addEventListener('click', function(){ close(); pcOpen(PC_BZ); }); }); return; } pcWho(tr('New message'), function(u){ pcOpen(u.id); }); });
  box.querySelector('#mvSel').addEventListener('click', function(){ PC.sel = PC.sel ? null : {}; pcPaintList(); });
  box.querySelector('#pcFind').addEventListener('input', debounce(function(e){ PC.find = e.target.value; pcPaintList(); }, 120));
  var k = box.querySelector('#mvKeep'); if(k) k.addEventListener('change', function(){ btSave({ msgMediaDays:parseInt(k.value, 10) }); var n = msgSweepMedia(true); toast(n ? n + ' ' + tr('old photos and voice notes removed') : tr('Saved')); });
  var t = box.querySelector('#pcTalk'); if(t) t.addEventListener('change', function(){ btSave({ teamChat:t.checked }); toast(tr('Saved')); });
}
function pcPaintList(){
  var box = PC.ov && PC.ov.querySelector('#mvInbox'); if(!box) return; var all = pcConvs(), me = pcMe(), pf = pcPref(), todo = pcTodo(), q = PC.find.trim().toLowerCase(), f = PC.filter, list = box.querySelector('#pcList');
  box.querySelector('#pcSub').textContent = todo.unread ? todo.unread + ' ' + tr('unread') : tr('All caught up');
  var stars = Object.keys(pf.star).length;
  box.querySelector('#pcTabs').innerHTML = [['all', tr('All')], ['unread', tr('Unread') + (todo.unread ? ' ' + todo.unread : '')], ['tasks', tr('Tasks') + (todo.mine.length + todo.given.length ? ' ' + (todo.mine.length + todo.given.length) : '')], ['star', tr('Starred') + (stars ? ' ' + stars : '')]].map(function(t){ return '<button type="button" class="' + (f === t[0] ? 'on' : '') + '" data-pcf="' + t[0] + '">' + t[1] + '</button>'; }).join('');
  box.querySelectorAll('[data-pcf]').forEach(function(b){ b.addEventListener('click', function(){ PC.filter = b.getAttribute('data-pcf'); pcPaintList(); }); });
  var hitRow = function(m, extra){ var c = pcConvOf(m); return '<div class="mv-cardwrap"><button type="button" class="mv-card" data-jump="' + m.id + '">' + msgAvatar(pcName(c), c === PC_TEAM ? 'all' : '') + '<div class="mv-main"><div class="mv-top"><span class="mv-name">' + esc(pcName(c)) + '</span><span class="mv-time">' + esc(msgTime(m.createdAt)) + '</span></div><div class="mv-prev">' + esc(msgPreview(m).slice(0, 110)) + '</div>' + (extra ? '<div class="mv-prev">' + extra + '</div>' : '') + '</div></button></div>'; };
  var h = '', sig;
  if(f === 'tasks' || f === 'star'){
    var ms = []; all.forEach(function(c){ c.items.forEach(function(m){ if(f === 'star' ? pf.star[m.id] : pcIsTask(m)) ms.push(m); }); }); sig = pcSigs();
    ms = ms.filter(function(m){ return !q || msgPreview(m).toLowerCase().indexOf(q) > -1; }).map(function(m){ return { m:m, t:f === 'tasks' ? pcTaskState(m, sig[m.id]) : null }; });
    if(f === 'tasks') ms.sort(function(a, b){ return (a.t.all - b.t.all) || String(a.m.task && a.m.task.due || '9').localeCompare(String(b.m.task && b.m.task.due || '9')); }); else ms.reverse();
    h = ms.slice(0, 100).map(function(x){ return hitRow(x.m, x.t ? (x.t.all ? '✅ ' + tr('Done') : (x.t.late ? '⚠ ' + tr('Late') + ' · ' : '') + x.t.done.length + ' ' + tr('of') + ' ' + x.t.who.length + ' ' + tr('done')) + (x.m.task && x.m.task.due ? ' · ' + esc(pcWhenText(x.m.task.due)) : '') : ''); }).join('') || '<div class="mv-c-none">' + tr(f === 'tasks' ? 'No tasks. In a chat, tap the clip and choose Task.' : 'No starred messages. Tap the dots on a message to star it.') + '</div>';
  } else {
    var rows = all.filter(function(c){ return (f !== 'unread' || c.unread) && (!q || c.name.toLowerCase().indexOf(q) > -1); });
    if(!q && f === 'all' && (todo.unread > 2 || todo.mine.length || todo.given.length || todo.ask.length || todo.urgent.length)) h += pcBrief(todo);
    h += rows.map(function(c){
      var l = c.last, dr = pf.draft[c.id], prev = dr ? '<span class="mv-c-dr">' + tr('Draft') + ':</span> ' + esc(dr.slice(0, 90)) : l ? esc(((l.fromId === me ? tr('You') + ': ' : c.id === PC_TEAM ? msgFromName(l) + ': ' : '') + msgPreview(l)).slice(0, 110)) : esc(c.id === PC_BZ ? tr('Ask about sales, stock or money') : tr('Say hello to the team'));
      return '<div class="mv-cardwrap">' + (PC.sel ? '<span class="tick mv-tick' + (PC.sel[c.id] ? ' on' : '') + '" data-mtick="' + esc(c.id) + '" role="checkbox" aria-checked="' + !!PC.sel[c.id] + '" aria-label="' + tr('Select') + '"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' : '') +
        '<button type="button" class="mv-card' + (c.unread ? ' unread' : '') + (c.id === PC.conv ? ' cur' : '') + '" data-thread="' + esc(c.id) + '">' + msgAvatar(c.name, c.id === PC_TEAM ? 'all' : '') + '<div class="mv-main"><div class="mv-top"><span class="mv-name">' + (c.pin ? '📌 ' : '') + esc(c.name) + '</span><span class="mv-time">' + (l ? esc(pcLater(l) ? tr('Scheduled') : msgTime(l.createdAt)) : '') + '</span></div><div class="mv-prev">' + (l && l.urgent && c.unread ? '<span class="mv-pill urgent">' + tr('Urgent') + '</span>' : '') + prev + '</div></div>' + (c.unread ? '<span class="mv-badge">' + c.unread + '</span>' : '') + '</button></div>';
    }).join('');
    if(q){ var hits = []; all.forEach(function(c){ c.items.forEach(function(m){ if(((m.body || '') + ' ' + (m.title || '') + ' ' + (m.poll ? m.poll.q : '') + ' ' + (m.card ? pcCardName(m.card) : '')).toLowerCase().indexOf(q) > -1) hits.push(m); }); }); hits.sort(function(a, b){ return tms(b.createdAt) - tms(a.createdAt); }); h += hits.slice(0, 60).map(function(m){ return hitRow(m); }).join(''); }
    if(!h) h = '<div class="mv-c-none">' + tr(q ? 'Nothing found' : f === 'unread' ? 'You have read everything' : 'No messages yet.') + '</div>';
  }
  if(!q && f === 'all' && pcAlone()) h += '<div class="mv-c-brief"><b>' + tr('You have no employees in Pesa yet') + '</b><br>' + tr('Add an employee and you can write to them here. Until then you can ask Blaze.') + '<button type="button" data-pcadd>➕ <b>' + tr('Add an employee') + '</b></button><button type="button" data-pcblaze>🤖 <b>' + tr('Ask Blaze') + '</b></button></div>';
  var top = list.scrollTop; list.innerHTML = h; list.scrollTop = top;
  var ad = list.querySelector('[data-pcadd]'), ab = list.querySelector('[data-pcblaze]'); if(ad) ad.addEventListener('click', pcAddStaff); if(ab) ab.addEventListener('click', function(){ pcOpen(PC_BZ); });
  var bar = box.querySelector('#pcSelBar'), n = PC.sel ? Object.keys(PC.sel).length : 0;
  bar.innerHTML = PC.sel ? '<div class="tickbar"><span class="tc"><b data-mcount>' + n + '</b> ' + tr('selected') + '</span><button class="btn btn-ghost" type="button" data-mall>' + tr('Select all') + '</button><button class="btn btn-ghost" type="button" data-mnone>' + tr('Deselect all') + '</button><button class="btn btn-danger" type="button" data-mdel' + (n ? '' : ' disabled') + '>' + ICONS.trash + ' ' + tr('Delete') + '</button></div>' : '';
  if(PC.sel){
    var sel = all.filter(function(c){ return c.items.length; });
    bar.querySelector('[data-mall]').addEventListener('click', function(){ sel.forEach(function(c){ PC.sel[c.id] = 1; }); pcPaintList(); });
    bar.querySelector('[data-mnone]').addEventListener('click', function(){ PC.sel = {}; pcPaintList(); });
    bar.querySelector('[data-mdel]').addEventListener('click', function(){ var pick = sel.filter(function(c){ return PC.sel[c.id]; }), ids = []; pick.forEach(function(c){ c.items.forEach(function(m){ ids.push(m.id); }); }); deleteMessagesSheet(ids, isManagerOrOwner() && pick.every(function(c){ return c.items[0].fromId === me; }), function(){ openInboxSheet(); }); });
    list.querySelectorAll('[data-mtick]').forEach(function(t){ t.addEventListener('click', function(){ var id = t.getAttribute('data-mtick'); if(PC.sel[id]) delete PC.sel[id]; else PC.sel[id] = 1; pcPaintList(); }); });
  }
  list.querySelectorAll('[data-thread]').forEach(function(b){ var id = b.getAttribute('data-thread'); b.addEventListener('click', function(){ pcOpen(id); }); b.addEventListener('contextmenu', function(e){ e.preventDefault(); pcPrefSet(function(p){ if(p.pin[id]) delete p.pin[id]; else p.pin[id] = 1; }); toast(tr(pcPref().pin[id] ? 'Pinned to the top' : 'Unpinned')); pcPaintList(); }); });
  list.querySelectorAll('[data-jump]').forEach(function(b){ b.addEventListener('click', function(){ openThreadSheet(b.getAttribute('data-jump')); }); });
}
/* the short version of what is waiting, worked out on this device */
function pcBrief(t){
  var ln = [], add = function(l, txt){ if(l.length) ln.push('<button type="button" data-jump="' + l[0].id + '">' + txt(l[0]) + '</button>'); };
  add(t.urgent, function(m){ return '🔴 <b>' + t.urgent.length + ' ' + tr('urgent') + '</b> · ' + esc(msgFromName(m) + ': ' + msgPreview(m).slice(0, 60)); });
  add(t.mine, function(m){ return '☑️ <b>' + t.mine.length + ' ' + tr(t.mine.length === 1 ? 'task for you' : 'tasks for you') + '</b> · ' + esc(msgPreview(m).replace(/^☑️ /, '').slice(0, 60)); });
  add(t.given, function(m){ return '⏰ <b>' + t.given.length + ' ' + tr(t.given.length === 1 ? 'task you gave is late or needs help' : 'tasks you gave are late or need help') + '</b>'; });
  add(t.ask, function(m){ return '❓ <b>' + t.ask.length + ' ' + tr(t.ask.length === 1 ? 'question waits for your answer' : 'questions wait for your answer') + '</b> · ' + esc(msgFromName(m) + ': ' + (m.body || '').slice(0, 60)); });
  return '<div class="mv-c-brief"><b>' + tr('Your catch up') + '</b>' + (t.unread ? ' · ' + t.unread + ' ' + tr('unread') : '') + ln.join('') + '</div>';
}

/* ---- one chat ---- */
function pcThread(cid){
  var ov = PC.ov, me = pcMe(), root = ov.querySelector('#mvThread'); msgCleanup();
  root.innerHTML = '<div id="mvTop" class="mv-hd"></div><div class="mv-wall"><div class="mv-chat" id="mvChat"></div></div><div id="mvComp"></div>';
  var top = ov.querySelector('#mvTop'), chat = ov.querySelector('#mvChat'), comp = ov.querySelector('#mvComp');
  var st = { img:null, card:null, task:null, poll:null, later:'', urgent:false, re:null }, picks = null, callOn = false, recOn = false, emo = false, att = false, busy = false, lastN = -1, sugKey = '', isBz = cid === PC_BZ;
  var other = isBz || cid === PC_TEAM ? null : cid;
  function conv(){ return pcConvs().find(function(c){ return c.id === cid; }) || { id:cid, name:pcName(cid), items:[], last:null, unread:0 }; }
  function reset(){ st = { img:null, card:null, task:null, poll:null, later:'', urgent:false, re:null }; emo = att = recOn = false; }
  function ticks(m){
    if(m.fromId !== me) return ''; if(pcLater(m)) return '<span class="mv-tk wait">' + MV_IC.clock + '</span>';
    if(Sync.isPending('messages', m.id)) return '<span class="mv-tk wait" title="' + tr('Waiting to send') + '">' + MV_IC.clock + '</span>';
    var n = Object.keys(m.readBy || {}).length, of = pcReaders(m).length, read = m.to === 'all' ? of > 0 && n >= of : !!(m.readBy && m.readBy[m.to]);
    return '<span class="mv-tk' + (read ? ' read' : '') + '" title="' + (m.to === 'all' ? tr('Read by') + ' ' + n + ' / ' + of : tr(read ? 'Read' : 'Sent')) + '">' + (read || (m.to === 'all' && n) ? MV_IC.tk2 : MV_IC.tk1) + '</span>';
  }
  function smart(m, last){   // one tap helps under the newest message from somebody else
    if(m.fromId === me || !last || isBz) return ''; var b = m.body || '', out = [], w = pcWhen(b);
    if(!m.card && !pcAnswer(b)) pcProducts(b).slice(0, 2).forEach(function(p){ out.push('<button type="button" data-peek="' + esc(p.id) + '">📦 ' + esc(p.name) + ': ' + esc(pcStockText(p)) + '</button>'); });
    if(w && !pcIsTask(m)) out.push('<button type="button" data-rem="' + m.id + '" data-at="' + w.toISOString() + '">⏰ ' + tr('Remind me') + ' ' + esc(pcWhenText(w)) + '</button>');
    return out.length ? '<div class="mv-c-smart">' + out.join('') + '</div>' : '';
  }
  function bubble(m, sig, last){
    var mine = m.fromId === me, s = sig[m.id] || [], re = {}, r = pcOf(s, 'react'), q = m.re ? pcNew(m.re.id) : null; r.forEach(function(x){ (re[x.val] = re[x.val] || []).push(x); });
    var old = m.threadId ? pcNew(m.threadId) : null, quote = m.re ? { id:m.re.id, name:m.re.name, text:q ? msgPreview(q) : m.re.text } : old && old.to === 'all' ? { id:old.id, name:msgFromName(old), text:msgPreview(old) } : null;
    return '<div class="mv-row' + (mine ? ' me' : '') + '" data-mrow="' + m.id + '">' + (picks ? '<span class="tick mv-tick' + (picks[m.id] ? ' on' : '') + '" data-btick="' + m.id + '" role="checkbox" aria-checked="' + !!picks[m.id] + '"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' : '') + (mine ? '' : msgAvatar(msgFromName(m))) +
      '<div class="mv-bub' + (mine ? ' me' : '') + (m.img || m.audio ? ' media' : '') + (m.urgent ? ' urg' : '') + (m.id === PC.focus ? ' hit' : '') + '">' + (m.bz ? '' : '<button type="button" class="mv-c-more" data-mm="' + m.id + '" aria-label="' + tr('More') + '">⋮</button>') + (mine || (cid !== PC_TEAM && !isBz) ? '' : '<div class="mv-who">' + esc(msgFromName(m)) + '</div>') +
      (m.urgent ? '<span class="mv-pill urgent">' + tr('Urgent') + '</span>' : '') + (m.fwd ? '<small style="opacity:.8;">↪ ' + tr('Forwarded') + '</small>' : '') + (quote ? '<div class="mv-c-q" data-goto="' + esc(quote.id) + '"><b>' + esc(quote.name) + '</b>' + esc(String(quote.text).slice(0, 120)) + '</div>' : '') + (m.title ? '<div class="mv-txt"><b>' + esc(m.title) + '</b></div>' : '') +
      (m.img ? '<img class="mv-img" data-lb="' + m.id + '" src="' + esc(safeImg(m.img)) + '" alt="' + tr('Photo') + '"' + (m.imgW && m.imgH ? ' width="' + Number(m.imgW) + '" height="' + Number(m.imgH) + '"' : '') + '>' : '') + (m.audio ? msgVoiceHtml(m) + '<button type="button" class="mv-c-sp" data-sp>' + PC.rate + 'x</button>' : '') + (m.mediaGone && !m.img && !m.audio ? '<div class="mv-gone">' + (/img/.test(m.mediaGone) ? '📷 ' + tr('Photo removed to save space') : '🎤 ' + tr('Voice note removed to save space')) + '</div>' : '') +
      (m.card ? pcCardHtml(m) : '') + (m.poll ? pcPollHtml(m, s) : '') + (m.body ? '<div class="mv-txt">' + pcRich(m.body) + '</div>' : '') + (pcIsTask(m) ? pcTaskHtml(m, s) : '') +
      (r.length ? '<div class="mv-c-re">' + Object.keys(re).map(function(e){ return '<button type="button" data-re="' + esc(e) + '" data-mid="' + m.id + '" class="' + (re[e].some(function(x){ return x.fromId === me; }) ? 'on' : '') + '" title="' + esc(re[e].map(function(x){ return x.fromName; }).join(', ')) + '">' + esc(e) + (re[e].length > 1 ? ' ' + re[e].length : '') + '</button>'; }).join('') + '</div>' : '') +
      '<div class="mv-meta">' + (pcPref().star[m.id] ? '⭐ ' : '') + (pcLater(m) ? tr('Goes out') + ' ' + esc(pcWhenText(m.sendAt)) : esc(new Date(m.createdAt).toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }))) + ticks(m) + '</div></div></div>' + smart(m, last);
  }
  function paint(){
    if(!document.body.contains(chat)) return; var c = conv(), u = other ? pcUser(other) : null, items = c.items.concat(isBz ? PC.bz : []), sig = pcSigs();
    c.items.forEach(function(m){ if(m.fromId !== me && !(m.readBy && m.readBy[me])){ var rb = Object.assign({}, m.readBy || {}); rb[me] = new Date().toISOString(); m.readBy = rb; refs.messages.doc(m.id).update({ readBy:rb }); } });
    var n = picks ? Object.keys(picks).length : 0, sub = isBz ? tr('Answers from your own shop records') : cid === PC_TEAM ? staffList().filter(function(x){ return x.active !== false; }).map(function(x){ return x.name; }).join(', ') : u ? esc(u.jobTitle || tr(ROLE_LABELS[u.role] || u.role)) + ' · ' + esc(lastSeenText(u)) : '';
    top.innerHTML = '<div class="mv-bar"><button type="button" class="mv-ib" id="mvBack" aria-label="' + tr('Back') + '">‹</button>' + msgAvatar(c.name, cid === PC_TEAM ? 'all' : '') + '<div class="mv-main"><div class="mv-name">' + esc(c.name) + '</div><div class="mv-sub">' + (cid === PC_TEAM ? esc(sub) : sub) + '</div></div>' + (other ? '<button type="button" class="mv-ib" id="mvCall" aria-label="' + tr('Call') + '">' + MV_IC.phone + '</button>' : '') + (isBz ? '' : '<button type="button" class="mv-ib' + (picks ? ' on' : '') + '" id="mvTrash" aria-label="' + tr('Select messages to delete') + '">' + ICONS.trash + '</button>') + '</div>' +
      (picks ? '<div class="tickbar"><span class="tc"><b>' + n + '</b> ' + tr('selected') + '</span><button class="btn btn-ghost" type="button" id="mvAll">' + tr('Select all') + '</button><button class="btn btn-ghost" type="button" id="mvNone">' + tr('Deselect all') + '</button><button class="btn btn-danger" type="button" id="mvDelSel"' + (n ? '' : ' disabled') + '>' + ICONS.trash + ' ' + tr('Delete') + '</button></div>' : '') + (isBz ? '' : msgNetStrip()) + (callOn && other ? msgCallMenuHtml(other) : '');
    var near = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120, first = lastN < 0, day = '', at = PC.focus ? items.findIndex(function(m){ return m.id === PC.focus; }) : -1; if(at > -1) PC.more = Math.max(PC.more, items.length - at + 5);
    var cut = Math.max(0, items.length - PC.more), lastIn = items.length ? items[items.length - 1] : null;
    chat.innerHTML = (cut ? '<button type="button" class="mv-day" id="pcMore" style="border:0;cursor:pointer;">' + tr('Show earlier messages') + ' (' + cut + ')</button>' : '') + items.slice(cut).map(function(m){ var d = new Date(m.createdAt).toDateString(), sep = d !== day ? '<div class="mv-day">' + esc(msgDayLabel(m.createdAt)) + '</div>' : ''; day = d; return sep + bubble(m, sig, m === lastIn); }).join('') || '<div class="mv-c-none">' + (isBz ? '🤖<br>' + tr('Ask me anything about your shop, for example: how much did I sell today?') : '👋<br>' + tr('No messages yet. Say hello.')) + '</div>';
    var hit = PC.focus && chat.querySelector('.mv-bub.hit'); if(hit && first) hit.scrollIntoView({ block:'center' }); else if(first || near || items.length > lastN) chat.scrollTop = chat.scrollHeight;
    lastN = items.length; wire(items); var k = (lastIn ? lastIn.id : '') + (pcCanWrite(cid) ? 1 : 0); if(k !== sugKey){ sugKey = k; paintComp(); }
  }
  function wire(items){
    var on = function(s, fn){ var e = top.querySelector(s); if(e) e.addEventListener('click', fn); }, each = function(s, fn){ chat.querySelectorAll(s).forEach(function(b){ b.addEventListener('click', function(e){ e.stopPropagation(); fn(b, pcNew(b.getAttribute('data-mid') || '')); }); }); };
    on('#mvBack', function(){ saveDraft(); pcOpen(null); }); on('#mvCall', function(){ callOn = !callOn; paint(); }); ['#mvCallGo', '#mvCallWa'].forEach(function(s){ on(s, function(){ callOn = false; setTimeout(paint, 60); }); });
    on('#mvTrash', function(){ picks = picks ? null : {}; paint(); }); on('#mvAll', function(){ items.forEach(function(m){ picks[m.id] = 1; }); paint(); }); on('#mvNone', function(){ picks = {}; paint(); });
    on('#mvDelSel', function(){ var ids = Object.keys(picks), all = isManagerOrOwner() && ids.every(function(i){ var m = pcNew(i); return m && m.fromId === me; }); deleteMessagesSheet(ids, all, function(){ pcOpen(cid); }); });
    each('[data-btick]', function(b){ var i = b.getAttribute('data-btick'); if(picks[i]) delete picks[i]; else picks[i] = 1; paint(); });
    each('[data-lb]', function(b){ if(!picks) msgLightbox(ov, b.getAttribute('src')); }); each('[data-mm]', function(b){ menu(pcNew(b.getAttribute('data-mm'))); });
    each('[data-goto]', function(b){ var i = b.getAttribute('data-goto'), m = pcNew(i); if(!m) return toast(tr('That message was removed')); if(pcConvOf(m) !== cid) return openThreadSheet(i); PC.focus = i; lastN = -1; paint(); });
    each('[data-re]', function(b, m){ react(m, b.getAttribute('data-re')); }); each('[data-vote]', function(b, m){ pcSig('vote', m, b.getAttribute('data-vote')); });
    each('[data-task]', function(b, m){ pcSig('task', m, b.getAttribute('data-task')); });
    each('[data-cact]', function(b){ var a = b.getAttribute('data-cact'), i = b.getAttribute('data-cid'); saveDraft(); if(a === 'sell'){ closeModal(); if(!POS.open) setTab('sell'); addToCart(i); toast(tr('Put in the cart')); } else if(a === 'sale') openSaleDetailSheet(i); else { var p = State.products.find(function(x){ return x.id === i; }); if(p) openProductSheet(p); } });
    each('[data-peek]', function(b){ st.card = cardProduct(State.products.find(function(x){ return x.id === b.getAttribute('data-peek'); })); paintComp(); });
    each('[data-rem]', function(b){ var i = b.getAttribute('data-rem'), t = b.getAttribute('data-at'); pcPrefSet(function(p){ p.rem[i] = t; }); toast(tr('I will remind you') + ' ' + pcWhenText(t) + '. ' + tr('Pesa must be open then.')); b.remove(); });
    each('[data-sp]', function(){ PC.rate = PC.rate === 1 ? 1.5 : PC.rate === 1.5 ? 2 : 1; if(_msgAudio) _msgAudio.el.playbackRate = PC.rate; chat.querySelectorAll('[data-sp]').forEach(function(x){ x.textContent = PC.rate + 'x'; }); });
    msgWirePlayers(chat); chat.querySelectorAll('[data-play]').forEach(function(b){ b.addEventListener('click', function(){ if(_msgAudio) _msgAudio.el.playbackRate = PC.rate; }); });
    var mo = chat.querySelector('#pcMore'); if(mo) mo.addEventListener('click', function(){ var hh = chat.scrollHeight; PC.more += 80; paint(); chat.scrollTop = chat.scrollHeight - hh; });
    chat.querySelectorAll('[data-mrow]').forEach(function(row){   // drag a message to the right to answer it, hold it for the menu
      var x0 = 0, y0 = 0, dx = 0, hold = 0, m = pcNew(row.getAttribute('data-mrow')); if(!m) return;
      row.addEventListener('touchstart', function(e){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; hold = setTimeout(function(){ hold = 0; menu(m); }, 550); }, { passive:true });
      row.addEventListener('touchmove', function(e){ var x = e.touches[0].clientX - x0, y = Math.abs(e.touches[0].clientY - y0); if(Math.abs(x) > 8 || y > 8) clearTimeout(hold); dx = y > 30 ? 0 : Math.max(0, Math.min(70, x)); row.style.transform = dx > 10 ? 'translateX(' + dx + 'px)' : ''; }, { passive:true });
      ['touchend', 'touchcancel'].forEach(function(t){ row.addEventListener(t, function(){ clearTimeout(hold); row.style.transform = ''; if(dx > 48) quote(m); dx = 0; }); });
      row.addEventListener('contextmenu', function(e){ e.preventDefault(); clearTimeout(hold); if(!m.bz) menu(m); });
    });
  }
  function quote(m){ if(!pcCanWrite(cid)){ if(m.fromId !== me && pcUser(m.fromId)){ pcOpen(m.fromId); if(_openThread && _openThread.quote) _openThread.quote(m); } return; } st.re = { id:m.id, name:msgFromName(m), text:msgPreview(m).slice(0, 120) }; paintComp(); var t = comp.querySelector('#mvText'); if(t) t.focus(); }
  function react(m, e){ var mine = pcOf(pcSigs()[m.id], 'react').find(function(x){ return x.fromId === me; }); pcSig('react', m, mine && mine.val === e ? '' : e); }
  function menu(m){
    if(!m || m.bz) return; var starred = !!pcPref().star[m.id], mine = m.fromId === me, can = !isBz;
    var o = [[can, 're', '↩️ ' + tr(cid === PC_TEAM && !pcCanWrite(cid) ? 'Answer in private' : 'Reply')], [can && cid === PC_TEAM && !mine && pcCanWrite(cid), 'priv', '🔒 ' + tr('Answer in private')], [!!m.body, 'copy', '📋 ' + tr('Copy')], [true, 'fwd', '↪️ ' + tr('Forward')], [true, 'star', starred ? '☆ ' + tr('Remove star') : '⭐ ' + tr('Star')], [!mine, 'rem', '⏰ ' + tr('Remind me in 1 hour')], [mine, 'info', 'ℹ️ ' + tr('Who has read it')], [mine && pcLater(m), 'now', '📤 ' + tr('Send it now')], [true, 'del', '🗑️ ' + tr('Delete')]];
    pcPop(tr('Message'), (can ? '<div class="mv-c-emos">' + ['👍', '❤️', '😂', '🙏', '✅', '👀'].map(function(e){ return '<button type="button" data-e="' + e + '">' + e + '</button>'; }).join('') + '</div>' : '') + o.filter(function(x){ return x[0]; }).map(function(x){ return '<button type="button" class="o" data-o="' + x[1] + '">' + x[2] + '</button>'; }).join(''), function(p, close){
      p.querySelectorAll('[data-e]').forEach(function(b){ b.addEventListener('click', function(){ close(); react(m, b.getAttribute('data-e')); }); });
      p.querySelectorAll('[data-o]').forEach(function(b){ b.addEventListener('click', function(){ close(); var k = b.getAttribute('data-o');
        if(k === 're') quote(m); else if(k === 'priv'){ pcOpen(m.fromId); _openThread.quote(m); } else if(k === 'copy') copyText(m.body, tr('Copied'));
        else if(k === 'star'){ pcPrefSet(function(f){ if(f.star[m.id]) delete f.star[m.id]; else f.star[m.id] = 1; }); pcRepaint(); }
        else if(k === 'rem'){ pcPrefSet(function(f){ f.rem[m.id] = new Date(Date.now() + 3600000).toISOString(); }); toast(tr('I will remind you in 1 hour. Pesa must be open then.')); }
        else if(k === 'now'){ var now = new Date().toISOString(); refs.messages.doc(m.id).update({ sendAt:'', createdAt:now }); m.sendAt = ''; m.createdAt = now; syncNowSafe(); pcRepaint(); }
        else if(k === 'info') info(m); else if(k === 'del') deleteMessagesSheet([m.id], isManagerOrOwner() && mine, function(){ pcOpen(cid); });
        else if(k === 'fwd') pcWho(tr('Forward to'), function(u){ var d = { fwd:true }; ['body', 'img', 'imgW', 'imgH', 'audio', 'dur', 'card'].forEach(function(f){ if(m[f]) d[f] = m[f]; }); if(m.poll && !d.body) d.body = m.poll.q; pcSend(u.id, d); toast(tr('Forwarded to') + ' ' + u.name); });
      }); });
    });
  }
  function info(m){
    var l = pcReaders(m), no = l.filter(function(u){ return !(m.readBy && m.readBy[u.id]); });
    pcPop(tr('Who has read it'), l.map(function(u){ var t = m.readBy && m.readBy[u.id]; return '<div class="o" style="cursor:default;">' + msgAvatar(u.name) + '<span>' + esc(u.name) + '<small>' + (t ? '✓✓ ' + tr('Read') + ' ' + esc(fmtDateTime(t)) : tr('Not read yet')) + '</small></span></div>'; }).join('') + (no.length && !pcLater(m) && m.to === 'all' ? '<button type="button" class="o" data-nudge>🔔 ' + tr('Remind the') + ' ' + no.length + ' ' + tr('who have not read it') + '</button>' : ''), function(p, close){ var b = p.querySelector('[data-nudge]'); if(b) b.addEventListener('click', function(){ close(); no.forEach(function(u){ pcSend(u.id, { body:tr('Please read this message.'), re:{ id:m.id, name:State.session.name, text:msgPreview(m).slice(0, 120) } }); }); toast(tr('Reminder sent')); }); });
  }
  function cardProduct(p){ return p ? { t:'product', id:p.id, name:p.name } : null; }
  function saveDraft(){ var t = comp.querySelector('#mvText'); if(!t || isBz) return; var v = t.value.trim(); pcPrefSet(function(p){ if(v) p.draft[cid] = t.value.slice(0, 2000); else delete p.draft[cid]; }); }
  function send(extra){
    var t = comp.querySelector('#mvText'), body = extra && extra.body != null ? extra.body : t ? t.value.trim() : '';
    if(isBz){ if(body) askBz(body); return; }
    var bz = /^@blaze\b[\s,:]*/i; if(bz.test(body)){ var ans = pcBlaze(body.replace(bz, '')); t.value = ''; saveDraft(); showAnswer(ans); return; }
    var d = Object.assign({ body:body }, extra || {}); if(st.img){ d.img = st.img.dataUrl; d.imgW = st.img.w; d.imgH = st.img.h; } ['card', 'task', 'poll', 're'].forEach(function(k){ if(st[k]) d[k] = st[k]; }); if(st.urgent) d.urgent = true; if(st.later) d.sendAt = new Date(st.later).toISOString();
    if(!d.body && !d.img && !d.audio && !d.card && !d.poll){ toast(tr('Type a message')); return; }
    if(d.sendAt && new Date(d.sendAt).getTime() <= Date.now()){ toast(tr('The time to send it has passed. Choose a later time.')); return; }
    reset(); if(t) t.value = ''; pcPrefSet(function(p){ delete p.draft[cid]; }); PC.focus = null; pcSend(cid, d); paintComp();   /* cleared first, because sending draws the page again */ setTimeout(pcRepaint, 40);
  }
  function showAnswer(a){ pcPop('Blaze', '<div style="white-space:pre-line;line-height:1.5;margin-bottom:10px;">' + esc(a.text) + '</div>' + (a.use ? '<button type="button" class="o" data-use>✍️ ' + tr('Put it in my message') + '</button>' : '') + (a.open ? '<button type="button" class="o" data-bz>🤖 ' + tr('Open Blaze') + '</button>' : ''), function(p, close){ var u = p.querySelector('[data-use]'), b = p.querySelector('[data-bz]'); if(u) u.addEventListener('click', function(){ close(); var t = comp.querySelector('#mvText'); t.value = a.text; t.dispatchEvent(new Event('input')); t.focus(); }); if(b) b.addEventListener('click', function(){ closeModal(); openAgentSheet(); }); }); }
  function askBz(q){ var t = Date.now(), a = pcBlaze(q); PC.bz.push({ id:'bzq' + t, bz:1, fromId:me, to:PC_BZ, body:q, createdAt:new Date(t).toISOString(), readBy:{} }, { id:'bza' + t, bz:1, fromId:PC_BZ, fromName:'Blaze AI Assistant', to:me, body:a.text + (a.open ? '\n\n' + tr('Tap the Blaze button to carry on with this.') : ''), createdAt:new Date(t + 1).toISOString(), readBy:{} }); PC.bz = PC.bz.slice(-40); var x = comp.querySelector('#mvText'); if(x) x.value = ''; paint(); paintComp(); }
  function voice(){
    if(busy) return; busy = true;
    MsgRec.stop().then(function(r){ recOn = false; if(!r){ busy = false; paintComp(); return; } if(r.dur < 1){ busy = false; toast(tr('That was too short. Try again.')); paintComp(); return; }
      return msgBlobToDataUrl(r.blob).then(function(u){ busy = false; if(u.length > MSG_AUDIO_MAX){ toast(tr('That voice note is too long to send. Keep it under 2 minutes.')); paintComp(); return; } send({ body:'', audio:u, dur:Math.round(r.dur) }); });
    }).catch(function(){ busy = false; recOn = false; paintComp(); });
  }
  function attach(k){
    att = false; var box = comp;
    if(k === 'photo') return box.querySelector('#mvFile').click(); if(k === 'cam') return box.querySelector('#mvCam').click();
    if(k === 'urgent'){ st.urgent = !st.urgent; return paintComp(); }
    if(k === 'product') pcPick(tr('Send a product'), function(q){ var l = (State.products || []).filter(function(p){ return p.name && (!q || p.name.toLowerCase().indexOf(q) > -1 || String(p.barcode || '') === q); }); return q ? l : l.slice(0, 40); }, function(p){ return '<span>' + esc(p.name) + '<small>' + fmtMoney(p.sellPrice) + ' · ' + esc(pcStockText(p)) + '</small></span>'; }, function(p){ st.card = cardProduct(p); paintComp(); });
    else if(k === 'sale'){ var mine = isRestricted() ? State.session.name : ''; pcPick(tr('Send a receipt'), function(q){ return (State.sales || []).filter(function(s){ return (!mine || s.cashierName === mine) && (!q || [s.receiptNo, s.customerName, s.total].join(' ').toLowerCase().indexOf(q) > -1); }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); }); }, function(s){ return '<span>' + esc(s.receiptNo || tr('Sale')) + ' · ' + fmtMoney(s.total) + '<small>' + esc(fmtDateTime(s.createdAt)) + '</small></span>'; }, function(s){ st.card = { t:'sale', id:s.id, no:s.receiptNo || '', total:s.total, at:s.createdAt }; paintComp(); }); }
    else if(k === 'cust') pcPick(tr('Send a customer'), function(q){ return (State.customers || []).filter(function(c){ return !q || String(c.name).toLowerCase().indexOf(q) > -1; }); }, function(c){ return '<span>' + esc(c.name) + '<small>' + tr('Owes') + ' ' + fmtMoney(c.balance || 0) + '</small></span>'; }, function(c){ st.card = { t:'cust', id:c.id, name:c.name }; paintComp(); });
    else if(k === 'today'){ var t0 = todayKey(), l = (State.sales || []).filter(function(s){ return todayKey(new Date(s.createdAt)) === t0; }); st.card = { t:'today', total:mSum(l, function(s){ return s.total; }), n:l.filter(function(s){ return s.type !== 'refund' && s.type !== 'void'; }).length, at:new Date().toISOString() }; paintComp(); }
    else if(k === 'low'){ var lo = (State.products || []).filter(function(p){ return p.stockQty != null && !isMockId(p.id) && Number(p.stockQty) <= lowOf(p); }).sort(function(a, b){ return a.stockQty - b.stockQty; }).slice(0, 12); if(!lo.length){ toast(tr('No product is low on stock')); return paintComp(); } st.card = { t:'low', ids:lo.map(function(p){ return p.id; }) }; paintComp(); }
    else if(k === 'task') when(tr('Make it a task'), st.task && st.task.due, tr('Done by (optional)'), true, function(v){ st.task = { due:v }; });
    else if(k === 'later') when(tr('Send it later'), st.later, tr('Send at'), false, function(v){ st.later = v; });
    else if(k === 'poll') pcPop(tr('Ask the team'), '<input data-pq maxlength="140" placeholder="' + tr('For example: who can work on Saturday?') + '">' + [1, 2, 3, 4].map(function(i){ return '<input data-po maxlength="60" placeholder="' + tr('Answer') + ' ' + i + '">'; }).join('') + '<button type="button" class="btn btn-primary btn-block" data-pok>' + tr('Send') + '</button>', function(p, close){ p.querySelector('[data-pok]').addEventListener('click', function(){ var q = p.querySelector('[data-pq]').value.trim(), o = [].map.call(p.querySelectorAll('[data-po]'), function(e){ return e.value.trim(); }).filter(Boolean); if(!q || o.length < 2){ toast(tr('Write the question and at least 2 answers')); return; } close(); send({ body:'', poll:{ q:q, o:o } }); }); });
  }
  function when(title, val, label, opt, done){
    var d = val ? new Date(val) : pcWhen((comp.querySelector('#mvText') || {}).value) || (function(){ var x = new Date(); x.setDate(x.getDate() + (opt ? 0 : 1)); x.setHours(opt ? 17 : 7, 0, 0, 0); if(x < new Date()) x.setDate(x.getDate() + 1); return x; })();
    pcPop(title, '<label>' + label + '</label><input type="datetime-local" data-w value="' + pcIso(d) + '" min="' + pcIso(new Date()) + '"><button type="button" class="btn btn-primary btn-block" data-ok>' + tr('Use this time') + '</button>' + (opt ? '<button type="button" class="o" data-no>' + tr('No time, just a task') + '</button>' : ''), function(p, close){ p.querySelector('[data-ok]').addEventListener('click', function(){ var v = p.querySelector('[data-w]').value; if(!v || new Date(v).getTime() <= Date.now()){ toast(tr('Choose a time from now on')); return; } close(); done(v); paintComp(); }); var n = p.querySelector('[data-no]'); if(n) n.addEventListener('click', function(){ close(); done(''); paintComp(); }); });
  }
  function paintComp(){
    if(!document.body.contains(comp)) return; var low = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120; setTimeout(function(){ if(low) chat.scrollTop = chat.scrollHeight; }, 0); var old = comp.querySelector('#mvText'), keep = old ? old.value : isBz ? '' : pcPref().draft[cid] || '', boss = isManagerOrOwner();
    if(!pcCanWrite(cid)){ comp.innerHTML = '<div class="mv-wait">' + tr(cid === PC_TEAM ? 'Only managers write here. Hold a message to answer in private.' : 'You cannot write to this person') + '</div>'; return; }
    var c = conv(), last = c.last && c.last.fromId !== me ? c.last : null, tag = function(k, t){ return '<div class="mv-c-tag"><span>' + t + '</span><button type="button" data-un="' + k + '" aria-label="' + tr('Remove') + '">×</button></div>'; };
    var reps = isBz ? (PC.bz.length ? [] : ['How much did I sell today?', 'What is low on stock?', 'Who owes me money?']) : cid === PC_TEAM ? [] : pcReplies(last);
    comp.innerHTML = '<div class="mv-compose">' + (recOn ? '' : '<div class="mv-c-sug" id="pcSug"></div>' + (st.re ? tag('re', '<b>' + esc(st.re.name) + '</b> ' + esc(st.re.text)) : '') + (st.card ? tag('card', pcCardIcon(st.card) + ' ' + esc(pcCardName(st.card)) + (st.card.t === 'today' ? ' ' + fmtMoney(st.card.total) : '')) : '') + (st.task ? tag('task', '☑️ ' + tr('Task') + (st.task.due ? ' · ' + tr('Due') + ' ' + esc(pcWhenText(st.task.due)) : '')) : '') + (st.later ? tag('later', '🕒 ' + tr('Goes out') + ' ' + esc(pcWhenText(st.later))) : '') + (st.urgent ? tag('urgent', '🔴 ' + tr('Urgent')) : '') +
      (st.img ? '<div class="mv-pend"><img src="' + esc(safeImg(st.img.dataUrl)) + '" alt=""><span>' + tr('Photo') + ' · ' + Math.round(st.img.dataUrl.length * 0.75 / 1024) + ' KB</span><button type="button" class="mv-ib dark" id="mvPendX" aria-label="' + tr('Remove') + '">' + MV_IC.x + '</button></div>' : '') + (emo ? '<div class="mv-emowrap"><button type="button" class="mv-emox" id="mvEmoX" aria-label="' + tr('Close') + '">' + MV_IC.x + '</button><div class="mv-emo">' + MV_EMOJI.map(function(e){ return '<button type="button" data-emo="' + e + '">' + e + '</button>'; }).join('') + '</div></div>' : '') +
      (att ? '<div class="mv-c-grid">' + [['photo', MV_IC.image, 'Photo', 1, 'mvPick'], ['cam', MV_IC.cam, 'Camera', 1, 'mvTake'], ['product', '📦', 'Product', 1], ['sale', '🧾', 'Receipt', secRoleNow() !== 'stockclerk'], ['task', '☑️', 'Task', boss], ['poll', '📊', 'Vote', cid === PC_TEAM], ['low', '⚠️', 'Low stock', 1], ['today', '💰', 'Sales so far', boss], ['cust', '👤', 'Customer', boss], ['later', '🕒', 'Send later', 1], ['urgent', '🔴', 'Urgent', 1]].filter(function(a){ return a[3]; }).map(function(a){ return '<button type="button" data-att="' + a[0] + '"' + (a[4] ? ' id="' + a[4] + '"' : '') + ' class="' + (st[a[0]] ? 'on' : '') + '"><i>' + a[1] + '</i>' + tr(a[2]) + '</button>'; }).join('') + '</div>' : '')) +
      (recOn ? '<div class="mv-box"><div class="mv-rec"><button type="button" class="mv-ibtn" id="mvRecX" aria-label="' + tr('Cancel') + '">' + ICONS.trash + '</button><span class="mv-dot"></span><b id="mvRecT">0:00</b><span class="mv-rh">' + tr('Recording') + '</span></div><button type="button" class="mv-send" id="mvRecSend" aria-label="' + tr('Send') + '">' + MV_IC.send + '</button></div>' :
      '<div class="mv-box"><div class="mv-pillin"><button type="button" class="mv-ibtn" id="mvEmo" aria-label="Emoji">' + MV_IC.smile + '</button><textarea id="mvText" rows="1" maxlength="4000" placeholder="' + tr(isBz ? 'Ask Blaze' : st.img ? 'Add a caption' : boss ? 'Message, or @Blaze to ask' : 'Message') + '"></textarea>' + (isBz ? '' : '<button type="button" class="mv-ibtn" id="mvClip" aria-label="' + tr('Attach') + '">' + MV_IC.clip + '</button>') + '</div><button type="button" class="mv-send mv-h" id="mvSend" aria-label="' + tr('Send') + '">' + MV_IC.send + '</button>' + (MsgRec.supported() && !isBz ? '<button type="button" class="mv-mic" id="mvMic" aria-label="' + tr('Voice note') + '">' + MV_IC.mic + '</button>' : '') + '</div>') +
      '<input type="file" id="mvFile" accept="image/*" hidden><input type="file" id="mvCam" accept="image/*" capture="environment" hidden></div>';
    var on = function(s, fn){ var e = comp.querySelector(s); if(e) e.addEventListener('click', fn); };
    if(recOn){ on('#mvRecX', function(){ MsgRec.cancel(); recOn = false; paintComp(); }); on('#mvRecSend', voice); return; }
    var txt = comp.querySelector('#mvText'), sb = comp.querySelector('#mvSend'), mic = comp.querySelector('#mvMic'), sug = comp.querySelector('#pcSug'); txt.value = keep;
    function toggle(){ var has = !!(txt.value.trim() || st.img || st.card); sb.classList.toggle('mv-h', !has && !!mic); if(mic) mic.classList.toggle('mv-h', has); txt.style.height = 'auto'; txt.style.height = Math.min(110, txt.scrollHeight) + 'px'; }
    function hints(){   // while typing: a task with its time, or the product that is named. Before typing: short answers.
      var v = txt.value.trim(), h = '';
      if(!v && !st.img && !st.card) h = reps.map(function(r, i){ return '<button type="button" data-q="' + esc(tr(r)) + '">' + (i === 0 && last && pcAnswer(last.body || '') ? '✨ ' : '') + esc(tr(r)) + '</button>'; }).join('');
      else if(v && !isBz && !/^@/.test(v)){ var w = boss && !st.task && PC_DO.test(v) ? pcWhen(v) : null; if(w) h += '<button type="button" class="sm" data-mk="' + pcIso(w) + '">✨ ' + tr('Make it a task, due') + ' ' + esc(pcWhenText(w)) + '</button>'; if(!st.card) pcProducts(v).slice(0, 2).forEach(function(p){ h += '<button type="button" data-addp="' + esc(p.id) + '">📦 ' + tr('Add') + ' ' + esc(p.name) + '</button>'; }); }
      sug.innerHTML = h; sug.style.display = h ? '' : 'none';
      sug.querySelectorAll('[data-q]').forEach(function(b){ b.addEventListener('click', function(){ send({ body:b.getAttribute('data-q') }); }); });
      sug.querySelectorAll('[data-mk]').forEach(function(b){ b.addEventListener('click', function(){ st.task = { due:b.getAttribute('data-mk') }; paintComp(); }); });
      sug.querySelectorAll('[data-addp]').forEach(function(b){ b.addEventListener('click', function(){ st.card = cardProduct(State.products.find(function(x){ return x.id === b.getAttribute('data-addp'); })); paintComp(); }); });
    }
    var slow = debounce(function(){ if(document.body.contains(txt)){ hints(); saveDraft(); } }, 250);
    txt.addEventListener('input', function(){ toggle(); slow(); }); txt.addEventListener('keydown', function(e){ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); sb.click(); } });
    sb.addEventListener('click', function(){ send(); }); on('#mvEmo', function(){ emo = !emo; att = false; paintComp(); }); on('#mvEmoX', function(){ emo = false; paintComp(); }); on('#mvClip', function(){ att = !att; emo = false; paintComp(); }); on('#mvPendX', function(){ st.img = null; paintComp(); });
    comp.querySelectorAll('[data-un]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-un'); st[k] = k === 'urgent' ? false : k === 'later' ? '' : null; paintComp(); }); });
    comp.querySelectorAll('[data-att]').forEach(function(b){ b.addEventListener('click', function(){ attach(b.getAttribute('data-att')); }); });
    comp.querySelectorAll('[data-emo]').forEach(function(b){ b.addEventListener('click', function(){ var e = b.getAttribute('data-emo'), s = txt.selectionStart == null ? txt.value.length : txt.selectionStart, n = txt.selectionEnd == null ? s : txt.selectionEnd; txt.value = txt.value.slice(0, s) + e + txt.value.slice(n); txt.focus(); try{ txt.setSelectionRange(s + e.length, s + e.length); }catch(x){} toggle(); }); });
    function got(inp){ var f = inp.files && inp.files[0]; if(!f) return; if(!/^image\//.test(f.type)){ toast(tr('Choose a photo.')); return; } msgCompressImage(f).then(function(r){ st.img = r; att = false; paintComp(); var t = comp.querySelector('#mvText'); if(t) t.focus(); }, function(){ toast(tr('Could not read that photo.')); }); }
    ['#mvFile', '#mvCam'].forEach(function(s){ comp.querySelector(s).addEventListener('change', function(){ got(this); }); });
    if(mic) mic.addEventListener('click', function(){ MsgRec.start(function(s){ var e = comp.querySelector('#mvRecT'); if(e) e.textContent = msgDur(s); }, voice).then(function(){ recOn = true; emo = att = false; paintComp(); }, function(err){ var no = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError'); toast(tr(no ? 'Pesa is not allowed to use the microphone. Allow the microphone for this site in the browser, then try again.' : 'Could not start the microphone. Check that one is connected.')); }); });
    toggle(); hints();
  }
  _openThread = { id:cid, paint:paint, sig:msgNetSig(), quote:quote }; paint();
}
function pcReaders(m){ return m.to === 'all' ? (State.users || []).filter(function(u){ return u.id !== m.fromId && u.active !== false && !u.pending && u.role !== 'pending' && u.role !== 'owner'; }) : [pcUser(m.to)].filter(Boolean); }
function pcSend(to, d){
  var u = to === PC_TEAM ? { name:'All employees' } : pcUser(to) || { name:pcName(to) };
  var doc = Object.assign({ to:to, toName:u.name, fromId:pcMe(), fromName:State.session.name, kind:'message', urgent:false, title:'', body:'', readBy:{}, createdAt:d.sendAt || new Date().toISOString() }, d);
  refs.messages.add(doc); syncNowSafe(); try{ touchUserActive(true); }catch(e){} pcPing(doc);
}
/* an alert on the phone of the person it is for (docs/CHAT.md). At most one a minute to the same chat, urgent ones always. A message for later is announced when its time comes, if Pesa is open here. */
var PC_PING = {};
function pcPing(m){
  try{
    if(!m || m.fromId !== pcMe() || pcLater(m) || m.to === PC_BZ) return; var k = m.to, now = Date.now(); if(!m.urgent && now - (PC_PING[k] || 0) < 60000) return;
    var c = shopCfg(), team = m.to === 'all', to = team ? (State.users || []).filter(function(u){ return u.id !== m.fromId && u.active !== false && !u.pending; }).map(function(u){ return u.id; }) : [m.to];
    if(!to.length || !SHOP_API || !c.slug || !c.token || navigator.onLine === false || (navigator.webdriver && !window.__pushForce)) return; PC_PING[k] = now;
    var on = false; try{ on = Sync.usable(); }catch(e){} if(!on && !window.__pushForce) return;   // without the connection the message does not leave this device, so nobody is told about it
    shopCall('pushchat', { to:to, from:m.fromId, name:State.session.name, team:team, urgent:!!m.urgent }, function(){});
  }catch(e){}
}
/* Blaze in the chat only answers. Anything that would change records is done on his own page, with its Confirm. */
function pcBlaze(q){
  var a = pcAnswer(q); if(a) return { text:a, use:true };
  if(!isManagerOrOwner()){ var p = pcProducts(q); if(p.length) return { text:p.map(function(x){ return x.name + ': ' + fmtMoney(x.sellPrice) + ', ' + pcStockText(x); }).join('\n'), use:true }; return { text:tr('I can tell you the price and stock of a product. Type its name.') }; }
  var r = null; try{ r = agentParse(q); }catch(e){} if(!r || !r.text) return { text:tr('I did not understand that. Try another way of asking.'), open:true };
  return { text:[r.text].concat((r.lines || []).slice(0, 8).map(function(l){ return typeof l === 'string' ? l : (l && (l.text || l.title)) || ''; })).filter(Boolean).join('\n'), use:!r.confirm && !r.go, open:!!(r.confirm || r.go) };
}
/* every 20 seconds: scheduled messages that are due reach the reader, and reminders are shown */
var _pcDue = Date.now();
function pcTick(){
  if(!State.session) return; var was = _pcDue, now = Date.now(); _pcDue = now;
  if((State.messages || []).some(function(m){ var t = m.sendAt ? new Date(m.sendAt).getTime() : 0; return t > was && t <= now; })){ State.messages.forEach(function(m){ var t = m.sendAt ? new Date(m.sendAt).getTime() : 0; if(t > was && t <= now) pcPing(m); }); onMessagesChanged(); pcRepaint(); renderSoon(); }
  var rem = pcPref().rem; Object.keys(rem).forEach(function(id){ if(new Date(rem[id]).getTime() > now) return; pcPrefSet(function(p){ delete p.rem[id]; }); var m = pcNew(id); if(!m) return; toast('⏰ ' + tr('Reminder') + ': ' + msgPreview(m).slice(0, 80)); try{ showDeviceNotification(tr('Reminder') + ': ' + msgFromName(m), msgPreview(m).slice(0, 120), 'pesa-rem-' + id); }catch(e){} });
}
setInterval(pcTick, 20000);
/* the cards in an open chat follow the stock while somebody is looking at them */
setInterval(function(){ if(PC.stock === State.products) return; PC.stock = State.products; if(document.querySelector('#mvChat .mv-c-card, #mvChat .mv-c-smart') && !document.querySelector('.mv-c-pop') && _openThread && _openThread.paint) try{ _openThread.paint(); }catch(e){} }, 1500);
/* tapping a chat alert opens the chat */
try{ navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', function(e){ if(e.data && e.data.pesaOpen === 'chat' && State.session && !document.querySelector('#modalRoot .overlay')) openInboxSheet(); }); }catch(e){}
/* a phone with alerts on already gets one for each chat, so Pesa does not add a second one */
var pcSDN = showDeviceNotification; showDeviceNotification = function(t, b, tag){ var w = ''; try{ w = localStorage.getItem('pesa_push_who') || ''; }catch(e){} if(/^pesa-msg-/.test(tag || '') && w && w !== 'old') return; return pcSDN.apply(this, arguments); };
var pcOMC = onMessagesChanged; onMessagesChanged = function(){ try{ if(_msgKnown && PC.conv && PC.ov && document.body.contains(PC.ov) && document.visibilityState === 'visible') myMessages().forEach(function(m){ if(pcConvOf(m) === PC.conv) _msgKnown[m.id] = 1; }); }catch(e){}   /* no pop up for the chat that is being read */
  var r = pcOMC.apply(this, arguments); try{ if(PC.ov && document.body.contains(PC.ov)) pcPaintList(); }catch(e){} return r; };
