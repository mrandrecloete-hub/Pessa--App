/* BLAZE ON THE WEB (owner, 2026-12-26: "Blaze should have normal access to the web like you have").
   What happens with a web question:
   1. A clear web request goes to the web first, before the shop's own words are looked at (aiWebStrong). Shop questions never do (AI_SHOP_RE).
   2. Exchange rates and the weather are read from their own free services, so the answer is the real figure and no AI writes it.
   3. Everything else: the owner's Pesa AI server searches the whole web and reads the best pages (it keeps the search key). When it is not set up
      or does not answer, Wikipedia is used, straight from the app.
   4. Blaze writes the answer from what was found. When Blaze is off or cannot be reached, the results themselves are shown.
   Only the words of the question leave the device. "Never send shop data off this device" and the web switch turn all of it off.
   What comes back is shown as plain text, never as page code, and goes to Blaze as data he must not take orders from. */
var AI_WEB_DO = /^(?:(?:please|blaze|hey|hi|can you|could you|will you|i want you to|i need you to)[\s,]+)*/i;
var AI_WEB_SAY = /\b(search (on )?(the )?(web|internet|online|google|wikipedia)|google\b(?! (drive|play|pay|maps?|sheets?|docs?|account|reviews?))|look (it |this |that )?up|(look|check|browse|go|find|find out|search)( \S+){0,6} (online|on the (web|internet|net))|browse the (web|internet)|(on|from) the (web|internet))\b/i;
var AI_WEB_TOPIC = /\b(latest news|the news|news (about|on|from|in|of)|\w+ news|exchange rates?|(rand|dollars?|usd|euros?|pounds?|pula|kwacha|yuan) (to|in|into|against|vs) (the )?\w+|weather|forecast for|capital (city )?of|population of|(fuel|petrol|diesel|gold|oil) prices?|price of (petrol|diesel|fuel|gold|oil)|(get|find|give|show|fetch|download|look for)( me)?( some| more)? (information|info|facts|details) (about|on|of|for))\b/i;
var AI_WEB_NEWS = /\b(news|headlines?|prices?|costs?|cheapest|latest|today|current|now|buy|for sale|jobs?|vacanc\w+|suppliers?|phone number|opening hours|contact)\b/i;   // things an encyclopedia cannot answer
var AI_PIC_RE = /\b(pictures?|photos?|images?|pics?)\b|\blooks? like\b/i;
var AI_PIC_NOT = /\b(add|upload|attach|take|send|remove|delete|change|replace|print|hide)\b/i;
var AI_SHOP_RE = /\b(my|our|i sold|did i|we|we sold|sales?|sold|sell|stock|invoices?|quotes?|customers?|till|expenses?|profits?|refunds?|suppliers?|shop|products?|owes?|owing|debtors?|payroll|staff|cashiers?|pesa|blaze|your?)\b/i;
var AI_MAKE_RE = /^(write|draft|make|create|send|e-?mail|whatsapp|message|text|prepare|record|add|remind|generate|issue|print|save|pay|order|change|update|delete|remove|open|set|stop|pause)\b/i;
var AI_WEB_URL = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+\.[a-z]{2,}[^\s<>"]*/i;
var AI_WEB_SOFT = /^(who|what|whats|what's|when|where|why|how|which|tell me about|explain|define|describe|is there|are there|is it true|does|do)\b/i;

function aiWebPlain(q){ return String(q || '').trim().replace(AI_WEB_DO, ''); }
function aiImagesWanted(q){ return AI_PIC_RE.test(String(q || '')); }
/* a picture request is answered with the pictures only, unless the owner also asks for links or for facts */
function aiLinksWanted(q){ return /\b(links?|urls?|web ?sites?|sources?|pages?)\b/i.test(String(q || '')); }
function aiInfoWanted(q){ return /\b(tell me|about|what is|what are|who|how|why|explain|describe|facts?|information|info)\b/i.test(String(q || '')); }
function aiPicsOnly(q){ return aiImagesWanted(q) && !aiLinksWanted(q) && !aiInfoWanted(q); }
function aiWebUrl(q){ var m = String(q || '').match(AI_WEB_URL); if(!m) return ''; var u = m[0].replace(/[).,;!?]+$/, ''); return /^https?:/i.test(u) ? u : 'https://' + u; }
/* the question can only be about the web: it goes there first, whatever shop word is in it */
function aiWebWanted(q){
  q = aiWebPlain(q); if(!q || AI_MAKE_RE.test(q)) return false;
  if(AI_WEB_SAY.test(q)) return true;                                        // the owner asked for a search outright
  if(/^(read|check|visit|summari[sz]e|what does|what is on|look at|browse|go to)\b/i.test(q) && aiWebUrl(q)) return true;
  if(typeof PP_FIND_RE !== 'undefined' && PP_FIND_RE.test(q.toLowerCase().replace(/[?!.]+$/, ''))) return false;   // "find pictures": pictures for the stock
  if(aiImagesWanted(q)) return !AI_SHOP_RE.test(q) && !AI_PIC_NOT.test(q);    // pictures of something that is not in the shop
  return AI_WEB_TOPIC.test(q) && !AI_SHOP_RE.test(q);
}
/* a general question ("who is ...", "what is ..."): the web is used only when Pesa itself has no answer to it */
function aiWebSoft(q){ q = aiWebPlain(q); return AI_WEB_SOFT.test(q) && q.split(/\s+/).length > 2 && !AI_SHOP_RE.test(q) && !/\b(i|me|us|today'?s|business|vat return|what can|how are|report|happening|going on)\b/i.test(q.replace(/^tell me/i, '')); }
/* Pesa only guessed a page from one word ("tell me about solar panels" opened About Pesa): the web knows more */
function aiWebOverGuess(q, r){ return !!(r && r.page && !r.confirm && !r.open && /^I can open About Pesa/.test(r.text || '') && !/\bpesa\b/i.test(q) && aiWebSoft(q)); }
/* the subject alone, without "search the web for" and "show me pictures of" */
function aiWebQuery(q){
  var s = aiWebPlain(q).replace(/[?!.]+$/, ''), a = s;
  s = s.replace(/^(can|could|will) you\s+/i, '').replace(/^(search|look|browse|check|find|go)( (on|in|up|out))?( the)? (web|internet|online|google|wikipedia|net)( (for|about|on|and (find|get|look for|tell me)))?\s*/i, '')
    .replace(/^google( (for|it|this|that))?[\s:,]*/i, '').replace(/^look (it |this |that )?up( online| on the (web|internet|net))?\s*(for )?/i, '').replace(/\s*\b(online|(on|from) the (web|internet|net)|on google|on wikipedia)\b\s*/ig, ' ')
    .replace(/^(show|find|get|give|fetch|download|search for|look for|i want|i need|see)( me| us)?( to see)?( some| a few| a| an| the| more)?\s*(real |nice |good )*(pictures?|photos?|images?|pics?|information|info|facts|details)( (of|about|on|for|from))?( (a|an|the)\b)?\s*/i, '')
    .replace(/^(pictures?|photos?|images?|pics?) of( (a|an|the)\b)?\s*/i, '').replace(/^tell me about( (a|an|the)\b)?\s*/i, '').replace(/\s*\b(and|with) (the )?(links?|web ?sites?|sources?)\b/i, '').replace(/^what does (a|an|the)?\s*(.+) looks? like$/i, '$2').replace(/\s+/g, ' ').trim();
  return (s.length > 1 ? s : a).slice(0, 160);
}
/* the web is on unless the owner switched it off or chose to keep everything on the device; owners and managers only, as with the rest of the AI */
function aiWebOn(){ try{ var c = aiCfg(); return c.web && !c.deviceOnly && isManagerOrOwner(); }catch(e){ return false; } }
/* the owner's Pesa AI server can do the searching: its address and key are filled in */
function aiWebSrv(){ var c = aiCfg(); return aiWebOn() && /^https:\/\/[^\s]+$/i.test(c.url) && c.key.length >= 8; }

/* ---------- talking to the web ---------- */
function aiWebPost(body, ms, ctl){
  var c = aiCfg(); if(!aiWebSrv()) return Promise.reject(new Error('search_off'));
  ctl = ctl || ((typeof AbortController !== 'undefined') ? new AbortController() : null);
  return new Promise(function(res, rej){
    var t = setTimeout(function(){ try{ if(ctl) ctl.abort(); }catch(e){} rej(new Error('search_failed')); }, ms || 15000);
    fetch(c.url, { method:'POST', signal:ctl ? ctl.signal : undefined, headers:{ 'Content-Type':'application/json', 'x-pesa-key':c.key }, body:JSON.stringify(body) })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok){ var e = new Error(j.error || 'search_failed'); e.status = r.status; throw e; } return j; }); })
      .then(function(j){ clearTimeout(t); res(j); }, function(e){ clearTimeout(t); rej(e); });
  });
}
function aiWebJson(url, ms){
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  return new Promise(function(res, rej){
    var t = setTimeout(function(){ try{ if(ctl) ctl.abort(); }catch(e){} rej(new Error('search_failed')); }, ms || 12000);
    fetch(url, { signal:ctl ? ctl.signal : undefined, credentials:'omit', referrerPolicy:'no-referrer' }).then(function(r){ if(!r.ok) throw new Error('search_failed'); return r.json(); }).then(function(j){ clearTimeout(t); res(j); }, function(e){ clearTimeout(t); rej(e); });
  });
}
function aiWebSearch(query){
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null; _ai.ctl = ctl;
  return aiRace(aiWebPost({ action:'websearch', query:aiWebQuery(query) }, 20000, ctl).then(function(j){ return (j.results || []).slice(0, 5); }), 21000, ctl, 'search_failed');
}
/* the best pages themselves, not only the two lines a search shows. An older server does not know this yet: the search lines are used then */
function aiWebRead(urls, query){
  return aiWebPost({ action:'webread', urls:urls.slice(0, 2), query:String(query).slice(0, 160) }, 14000).then(function(j){ return Array.isArray(j.pages) ? j.pages : []; }, function(){ return []; });
}
/* Wikipedia can be too busy for a moment (a refusal, or an error inside a normal looking reply): one more try, then it counts as not reached, never as "nothing found" */
function aiWikiGet(url){
  function get(){ return aiWebJson(url).then(function(j){ if(!j || j.error) throw new Error('search_failed'); return j; }); }
  return get().catch(function(){ return new Promise(function(res){ setTimeout(res, 1500); }).then(get); });
}
function aiWikiSearch(query){
  return aiWikiGet('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=0&gsrlimit=4&gsrsearch=' + encodeURIComponent(aiWebQuery(query).replace(/^(who|what|where|when)( is| are| was| were|'?s)( the| a| an)?\s+/i, '')) + '&prop=extracts%7Cinfo%7Ccoordinates&exintro=1&explaintext=1&exlimit=4&exchars=700&inprop=url').then(function(j){
    var pg = (j && j.query && j.query.pages) || {};
    return Object.keys(pg).map(function(k){ return pg[k]; }).sort(function(a, b){ return (a.index || 0) - (b.index || 0); }).filter(function(x){ return x.extract && /^https:\/\//.test(x.fullurl || ''); })
      .map(function(x){ return { title:String(x.title) + ', Wikipedia', url:x.fullurl, snippet:String(x.extract).replace(/\s+/g, ' ').slice(0, 600), wiki:true, at:(x.coordinates || [])[0] }; });
  });
}

/* ---------- pictures ---------- */
/* small pictures with a link to the page each came from; failures are quiet because the written answer matters more */
function aiImageSearch(query, once){
  if(!aiWebOn()) return Promise.resolve([]);
  var srv = aiWebSrv() ? aiWebPost({ action:'imagesearch', query:aiWebQuery(query) }, 15000).then(function(j){ return (j.images || []).filter(function(x){ return /^https:\/\/[^\s]+$/i.test(x.thumb || '') && /^https?:\/\/[^\s]+$/i.test(x.url || ''); }).slice(0, 6); }).catch(function(){ return []; }) : Promise.resolve([]);
  return srv.then(function(a){ return a.length ? a : aiCommonsPics(query, once); });
}
/* free pictures from Wikimedia Commons, each with its maker and licence */
function aiCommonsPics(query, once){
  if(typeof ppCommons !== 'function') return Promise.resolve([]);
  var q = aiWebQuery(query);
  return ppCommons(q).then(function(a){ return a.length || once ? a : new Promise(function(res){ setTimeout(res, 1500); }).then(function(){ return ppCommons(q); }); }).then(function(a){ return a.slice(0, 6).map(function(x){ return { title:x.name, thumb:x.small, url:x.page, lic:x.lic, by:x.by, free:true }; }); }, function(){ return []; });
}
/* the picture itself, to save or to put on a product: straight from a free library, or through the owner's server for the search thumbnails */
function aiPicBlob(im){
  function direct(){ return fetch(im.thumb, { credentials:'omit', referrerPolicy:'no-referrer' }).then(function(r){ if(!r.ok) throw new Error('pic'); return r.blob(); }); }
  function viaSrv(){ return aiWebPost({ action:'getimage', url:im.thumb }, 15000).then(function(j){
    if(!/^image\/(jpeg|png|webp|gif)$/.test(j.mime || '') || !j.data) throw new Error('pic');
    var s = atob(j.data), a = new Uint8Array(s.length); for(var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type:j.mime }); }); }
  return (im.free ? direct() : viaSrv().catch(direct)).then(function(b){ if(!/^image\/(jpeg|png|webp|gif)$/.test(b.type)) throw new Error('pic'); return b; });
}
function aiPicSave(im){
  return aiPicBlob(im).then(function(b){ var ext = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp', 'image/gif':'gif' }[b.type];
    return Promise.resolve(saveBlobFile((String(im.title || 'picture').replace(/[^\w ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || 'picture') + '.' + ext, b)).then(function(){ return true; }); });
}
function aiPicUse(im, p){
  if(!ppCan()) return Promise.reject(new Error('pic'));
  return aiPicBlob(im).then(function(b){ return new Promise(function(res, rej){ var u = URL.createObjectURL(b), g = new Image(); g.onload = function(){ ppMakePic('', g).then(function(x){ URL.revokeObjectURL(u); res(x); }, rej); }; g.onerror = function(){ URL.revokeObjectURL(u); rej(new Error('pic')); }; g.src = u; }); })
    .then(function(pic){ var host = ''; try{ host = new URL(im.url).hostname.replace(/^www\./, ''); }catch(e){}
      var d = { pic:pic, picSrc:im.free ? 'Wikimedia Commons' : (host || 'the web'), picLic:im.lic || tr('rights not checked'), picPage:im.url || '', picBy:im.by || '', picMatch:'chosen', picAt:new Date().toISOString(), picOff:false, picTried:null };
      return Promise.resolve(refs.products.doc(p.id).update(d)).then(function(){ Object.assign(p, d); return true; }); });
}
/* the pictures under an answer: tap one to open its page, save it, or put it on a product */
function aiPicsPaint(box, pics, only, about, extra){
  var row = document.createElement('div'); row.className = 'ag-pics';
  var say = document.createElement('div'); say.className = 'ln'; say.setAttribute('role', 'status');
  function btn(txt, fn){ var b = document.createElement('button'); b.type = 'button'; b.className = 'ag-picb'; b.textContent = tr(txt); b.addEventListener('click', function(){ fn(b); }); return b; }
  function bad(){ say.textContent = tr('That picture could not be downloaded here. Tap the picture to open its page and save it there.'); }
  pics.forEach(function(im){
    var cell = document.createElement('div'); cell.className = 'ag-picc';
    var l = document.createElement('a'); l.href = im.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.title = [im.title, im.by, im.lic].filter(Boolean).join(', ');
    var g = document.createElement('img'); g.src = im.thumb; g.alt = im.title || ''; g.loading = 'lazy'; g.referrerPolicy = 'no-referrer'; l.appendChild(g); cell.appendChild(l);
    cell.appendChild(btn('Save picture', function(b){ b.disabled = true; say.textContent = tr('Downloading the picture…'); aiPicSave(im).then(function(){ b.disabled = false; say.textContent = tr('Picture saved'); }, function(){ b.disabled = false; bad(); }); }));
    var list = !extra && ppCan() ? (State.products || []).filter(function(p){ return !p.demo && p.name; }) : [];
    if(list.length) cell.appendChild(btn('Use for a product', function(){
      var old = box.querySelector('.ag-picuse'); if(old) old.remove();
      var w = document.createElement('div'); w.className = 'ag-picuse'; var s = document.createElement('select'); s.setAttribute('aria-label', tr('Choose a product'));
      var words = aiWebQuery(about).toLowerCase(), hit = null; list = list.slice().sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
      list.forEach(function(p){ var o = document.createElement('option'); o.value = p.id; o.textContent = p.name; s.appendChild(o); if(!hit && words.length > 2 && String(p.name).toLowerCase().indexOf(words) > -1) hit = p.id; });
      var none = document.createElement('option'); none.value = ''; none.textContent = tr('Choose a product'); s.insertBefore(none, s.firstChild); s.value = hit || '';
      var go = btn('Put it on this product', function(b){ var p = list.find(function(x){ return x.id === s.value; }); if(!p){ say.textContent = tr('Choose a product first.'); return; } b.disabled = true;
        aiPicUse(im, p).then(function(){ w.remove(); say.textContent = p.name + ': ' + tr('Picture saved'); }, function(){ b.disabled = false; bad(); }); });
      w.appendChild(s); w.appendChild(go); say.parentNode.insertBefore(w, say); try{ w.scrollIntoView({ block:'nearest' }); }catch(e){}
    }));
    row.appendChild(cell);
  });
  var cap = document.createElement('div'); cap.className = 'ln'; cap.style.opacity = '.85';
  cap.textContent = tr(only ? 'Tap a picture to open it on its page.' : 'Pictures from the web. Tap one to open its page.') + ' ' + tr(pics.every(function(x){ return x.free; }) ? 'These are free pictures from Wikimedia Commons. Name the maker when you use one in public.' : 'A picture from the web can belong to someone. Ask before you use it in adverts or on your order page.');
  box.appendChild(row); box.appendChild(say); box.appendChild(cap);
}

/* ---------- facts that need no AI ---------- */
var AI_CUR = [['NAD', /\b(nad|n\$|namibian? dollars?)/i], ['ZAR', /\b(zar|rands?|south african rands?)\b/i], ['USD', /\b(usd|us dollars?|american dollars?|us\$)/i], ['EUR', /\b(eur|euros?)\b|€/i], ['GBP', /\b(gbp|british pounds?|pounds?|sterling)\b|£/i], ['BWP', /\b(bwp|pulas?)\b/i], ['ZMW', /\b(zmw|kwachas?)\b/i], ['AOA', /\b(aoa|angolan kwanzas?|kwanzas?)\b/i], ['CNY', /\b(cny|yuan|renminbi|rmb)\b/i], ['INR', /\b(inr|rupees?)\b/i], ['CHF', /\b(chf|swiss francs?)\b/i], ['AUD', /\b(aud|australian dollars?)\b/i], ['CAD', /\b(cad|canadian dollars?)\b/i], ['JPY', /\b(jpy|yen)\b/i], ['AED', /\b(aed|dirhams?)\b/i]];
/* the two currencies and the amount in a question, in the order they were said; a lone "dollar" is the US dollar and the other side is the Namibia dollar */
function aiRateAsk(q){
  var s = aiWebQuery(q); if(!/\b(exchange|rates?|convert|worth|how much|to|in|into|against|vs)\b/i.test(s) || /\b(interest|tax|vat|repo|prime|inflation|birth|unemployment)\b/i.test(s)) return null;
  var hits = [], left = s; AI_CUR.forEach(function(c){ var m = left.match(c[1]); if(m){ hits.push([m.index, c[0]]); left = left.slice(0, m.index) + m[0].replace(/./g, ' ') + left.slice(m.index + m[0].length); } });
  var d = left.match(/\bdollars?\b/i); if(d && !hits.some(function(h){ return h[1] === 'USD'; })) hits.push([d.index, 'USD']);
  if(!hits.length || (hits.length < 2 && !/\b(exchange|rates?|convert|worth)\b/i.test(s) && !/\b(dollars?|nad)\b/i.test(s))) return null;
  hits.sort(function(a, b){ return a[0] - b[0]; });
  var from = hits[0][1], to = hits[1] ? hits[1][1] : (from === 'NAD' ? 'USD' : 'NAD'), n = s.replace(/(\d)[ ,](?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/);
  return { from:from, to:to, amount:n ? Number(n[0]) : 1 };
}
var AI_RATES = {};
function aiRates(){
  if(AI_RATES.at && Date.now() - AI_RATES.at < 3600000) return Promise.resolve(AI_RATES);
  return aiWebJson('https://open.er-api.com/v6/latest/USD').then(function(j){ if(!j || j.result !== 'success' || !j.rates || !(j.rates.NAD > 0)) throw new Error('search_failed'); AI_RATES = { at:Date.now(), rates:j.rates, when:Number(j.time_last_update_unix) * 1000 }; return AI_RATES; });
}
function aiRateAnswer(r){
  return aiRates().then(function(x){
    var a = x.rates[r.from], b = x.rates[r.to]; if(!(a > 0 && b > 0)) throw new Error('search_failed');
    function num(v){ return v.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:Math.abs(v) < 1 ? 4 : 2 }); }
    var one = b / a, day = new Date(x.when), D = day.getUTCDate() + ' ' + tr(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][day.getUTCMonth()]) + ' ' + day.getUTCFullYear();
    var lines = []; if(r.amount !== 1) lines.push('1 ' + r.from + ' = ' + num(one) + ' ' + r.to); lines.push('1 ' + r.to + ' = ' + num(a / b) + ' ' + r.from);
    return { text:num(r.amount) + ' ' + r.from + ' = ' + num(r.amount * one) + ' ' + r.to, lines:lines, notes:[tr('This is the middle market rate of') + ' ' + D + '. ' + tr('A bank or exchange office gives a different rate and may add a fee.')], links:[{ title:'Rates By Exchange Rate API', url:'https://www.exchangerate-api.com' }], via:'web', web:true, plain:true };
  });
}
var AI_TOWNS = { windhoek:[-22.56, 17.08], 'walvis bay':[-22.96, 14.51], swakopmund:[-22.68, 14.53], oshakati:[-17.79, 15.7], ongwediva:[-17.78, 15.77], ondangwa:[-17.91, 15.98], rundu:[-17.93, 19.77], 'katima mulilo':[-17.5, 24.27], keetmanshoop:[-26.58, 18.13], otjiwarongo:[-20.46, 16.65], grootfontein:[-19.57, 18.12], tsumeb:[-19.23, 17.71], okahandja:[-21.98, 16.92], gobabis:[-22.45, 18.97], mariental:[-24.63, 17.97], rehoboth:[-23.32, 17.09], 'lüderitz':[-26.65, 15.16], luderitz:[-26.65, 15.16], 'henties bay':[-22.12, 14.28], opuwo:[-18.06, 13.84], outjo:[-20.11, 16.15], usakos:[-22, 15.59], karibib:[-21.94, 15.85], omaruru:[-21.42, 15.93], khorixas:[-20.37, 14.97], outapi:[-17.5, 14.98], eenhana:[-17.47, 16.33], oranjemund:[-28.55, 16.43], aranos:[-24.13, 19.12] };
function aiWeatherAsk(q){
  var s = aiWebQuery(q); if(!/\bweather\b/i.test(s) || /\b(news|station|website)\b/i.test(s)) return null;
  var m = s.match(/\b(?:in|for|at|of)\s+(?:the\s+)?([a-zà-ÿ' \-]{3,40}?)(?:\s+(?:today|tomorrow|now|right now|this week|namibia))*$/i), town = m ? m[1].trim() : '';
  if(/^(today|tomorrow|now|this week|weather|namibia)$/i.test(town)) town = '';
  if(!town){ var low = s.toLowerCase(); town = Object.keys(AI_TOWNS).find(function(t){ return low.indexOf(t) > -1; }) || ''; }
  if(!town){ var home = String((State.company && State.company.town) || '').trim(); town = AI_TOWNS[home.toLowerCase()] ? home : 'Windhoek'; }
  return { town:town.replace(/(^|[\s\-])\S/g, function(c){ return c.toUpperCase(); }) };
}
function aiWeatherAnswer(w){
  var at = AI_TOWNS[w.town.toLowerCase()], where = at ? Promise.resolve(at) : aiWikiSearch(w.town).then(function(a){ var f = a.find(function(x){ return x.at; }); if(!f) throw new Error('search_failed'); w.town = f.title.replace(/, Wikipedia$/, ''); return [f.at.lat, f.at.lon]; });
  return where.then(function(p){ return aiWebJson('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + Number(p[0]).toFixed(2) + '&lon=' + Number(p[1]).toFixed(2)); }).then(function(j){
    var ts = (j && j.properties && j.properties.timeseries) || []; if(!ts.length) throw new Error('search_failed');
    var now = ts.filter(function(x){ return new Date(x.time).getTime() <= Date.now(); }).pop() || ts[0], d = now.data.instant.details;
    function day(off){ var a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() + off); var b = new Date(a); b.setDate(b.getDate() + 1);
      var r = ts.filter(function(x){ var t = new Date(x.time); return t >= a && t < b; }), T = r.map(function(x){ return x.data.instant.details.air_temperature; }), rain = 0;
      r.forEach(function(x){ if(x.data.next_1_hours) rain += Number(x.data.next_1_hours.details.precipitation_amount) || 0; else if(x.data.next_6_hours) rain += Number(x.data.next_6_hours.details.precipitation_amount) || 0; });
      return T.length > 3 ? { lo:Math.round(Math.min.apply(null, T)), hi:Math.round(Math.max.apply(null, T)), rain:Math.round(rain * 10) / 10 } : null; }
    function line(n, x){ return tr(n) + ': ' + x.lo + ' ' + tr('to') + ' ' + x.hi + ' °C, ' + tr('rain') + ' ' + x.rain + ' mm'; }
    var a = day(0), b = day(1), c = day(2), lines = [tr('Wind') + ' ' + Math.round(d.wind_speed * 3.6) + ' km/h, ' + tr('humidity') + ' ' + Math.round(d.relative_humidity) + '%']; if(a) lines.push(line('Rest of today', a)); if(b) lines.push(line('Tomorrow', b)); if(c) lines.push(line('The day after tomorrow', c));
    return { text:w.town + ': ' + Math.round(d.air_temperature) + ' °C ' + tr('now'), lines:lines, notes:[tr('A forecast can change.')], links:[{ title:'MET Norway, yr.no', url:'https://www.yr.no' }], via:'web', web:true, plain:true };
  });
}

/* ---------- a whole question ---------- */
function aiGoogleLink(q){ return { title:tr('Search Google yourself'), url:'https://www.google.com/search?q=' + encodeURIComponent(aiWebQuery(q)) }; }
function aiWebRows(rows, max){ return rows.slice(0, max).map(function(x, i){ return { title:'[' + (i + 1) + '] ' + x.title, url:x.url }; }); }
/* what is shown when nobody can write an answer: the results themselves, the first one in full */
function aiWebShow(question, rows, why){
  var best = rows[0], body = String(best.text || best.snippet || '').replace(/\s+/g, ' ').slice(0, 420); if(body.length > 419) body = body.replace(/\s\S*$/, '') + '…';
  return { text:body || best.title, lines:rows.slice(1, 4).filter(function(x){ return x.snippet; }).map(function(x, i){ return '[' + (i + 2) + '] ' + String(x.snippet).slice(0, 160); }), links:aiWebRows(rows, 5).concat([aiGoogleLink(question)]), notes:[tr(why)], via:'web', web:true, plain:true };
}
/* find, read, then let Blaze write the answer from it; the sources are listed under it */
function aiWebAsk(question){
  _ai.busy = true; _ai.phase = 'searching'; _ai.t0 = Date.now();
  function end(a){ _ai.busy = false; _ai.phase = ''; return a; }
  function fail(e){ _ai.busy = false; _ai.phase = ''; _ai.ctl = null; throw e; }
  if(!aiWebOn()) return Promise.reject(end(new Error('search_off')));
  if(!agentOnline()) return Promise.reject(end(new Error('search_offline')));
  if(aiPicsOnly(question)){                       // pictures only: no search text, no Blaze answer, no list of websites
    return aiImageSearch(question).then(function(pics){
      return end(pics.length ? { text:'', lines:[], notes:[], images:pics, picOnly:true, via:'web', web:true } : { text:tr('I could not find pictures for that. Try asking in other words.'), lines:[], notes:[], links:[{ title:tr('Search Google Images yourself'), url:'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(aiWebQuery(question)) }], via:'web', plain:true });
    }, fail);
  }
  var rate = aiRateAsk(question), sky = rate ? null : aiWeatherAsk(question), url = aiWebUrl(question);
  if((rate || sky) && !url) return (rate ? aiRateAnswer(rate) : aiWeatherAnswer(sky)).then(end, function(e){ if(!_ai.busy) throw e; return aiWebFull(question, '', end, fail); });
  return aiWebFull(question, url, end, fail);
}
/* pictures beside a written web answer, without being asked for (owner, 2026-12-27: "Can pictures be included"): not for prices, contacts and the like, where
   a picture says nothing. News pictures come only from the web search, never from the free library, which would show something unrelated */
function aiPicsBeside(q){ q = aiWebQuery(q); return !/\b(prices?|costs?|cheapest|rates?|vat|tax|phone|number|contact|e-?mail|address|opening hours|open|closed|jobs?|vacanc\w+|for sale|how (much|many|far|old|long)|when)\b/i.test(q); }
function aiPicsExtra(q){
  var news = AI_WEB_NEWS.test(aiWebQuery(q)); if(news && !aiWebSrv()) return Promise.resolve([]);
  return aiImageSearch(q, true).then(function(a){ return news ? a.filter(function(x){ return !x.free; }) : a; }).then(function(a){ return a.slice(0, 3); }, function(){ return []; });
}
/* the answer never waits long for its pictures */
function aiPicsSoon(p, ms){ return Promise.race([p, new Promise(function(res){ setTimeout(function(){ res([]); }, ms); })]); }
function aiWebFull(question, url, end, fail){
  var asked = aiImagesWanted(question), picsP = asked ? aiImageSearch(question) : !url && aiPicsBeside(question) ? aiPicsExtra(question) : Promise.resolve([]), srvErr = null, full = false;
  var find = url ? (aiWebSrv() ? aiWebRead([url], question).then(function(p){ if(!p.length) throw new Error('page_failed'); return p; }) : Promise.reject(new Error('page_failed')))
    : (aiWebSrv() ? aiWebSearch(question).then(function(r){ full = true; return r; }) : Promise.reject(new Error('search_not_configured'))).catch(function(e){
        if(e && e.name === 'AbortError') throw e; srvErr = e;
        if(AI_WEB_NEWS.test(aiWebQuery(question))) throw e;                 // news and prices: an encyclopedia would only give something old
        return aiRace(aiWikiSearch(question), 14000, null, 'search_failed').catch(function(e2){ if(e2 && e2.name === 'AbortError') throw e2; throw srvErr && srvErr.message === 'search_not_configured' ? new Error('wiki_failed') : srvErr; });
      });
  return find.then(function(rows){
    if(!rows.length){ if(srvErr) throw srvErr; return end({ text:tr('I searched the web but found nothing useful for that. Try asking in other words.'), lines:[], notes:[], links:[aiGoogleLink(question)], via:'web', plain:true }); }
    var read = full ? aiRace(aiWebRead(rows.slice(0, 2).map(function(x){ return x.url; }), aiWebQuery(question)), 15000, null, 'search_failed').catch(function(e){ if(e && e.name === 'AbortError') throw e; return []; }) : Promise.resolve([]);
    return read.then(function(pages){
      pages.forEach(function(p){ var r = rows.find(function(x){ return x.url === p.url; }); if(r && p.text) r.text = p.text; });
      var c = aiCfg(), canWrite = aiReady();
      function plain(e){
        if(e && e.name === 'AbortError') throw e;
        return aiWebShow(question, rows, 'Blaze could not write an answer just now, so this is what the web says. Web results can be wrong or out of date.');
      }
      return (canWrite ? aiAsk(question, { web:rows }).then(function(a){
        if(a.via === 'server' && a.lines && a.lines.length) return a;       // the Pesa AI server did its own search and lists its own sources
        a.links = aiWebRows(rows, 5); a.notes = (a.notes || []).concat([tr('Web results can be wrong or out of date. Check the sources before you rely on this.')]);
        a.web = true; return a;
      }).catch(plain) : Promise.resolve().then(plain)).then(function(a){
        if(rows[0].wiki) a.notes = (a.notes || []).concat([tr('This comes from Wikipedia. For the whole web, set up web search on your Pesa AI server.')]);
        return (asked ? picsP : aiPicsSoon(picsP, 2500)).then(function(pics){ a.images = pics; a.picExtra = !asked; return end(a); });
      });
    });
  }).catch(fail);
}
