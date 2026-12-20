/* ============================== PESA STUDIO: edit pictures, make price tags and posters, price list ==============================
 * Everything is drawn on this device with a canvas. Nothing is uploaded. Blaze only opens the studio and fills in the words;
 * prices always come from the shop records. Wording avoids dashes on purpose. */
var ST_MAX_SIDE = 1600, ST_UNDO = 5;
var ST_COLORS = { green:'#0B7A5C', navy:'#12355B', red:'#B3261E', black:'#1B1B1B', gold:'#8A5A00' };

function stNewCanvas(w, h){ var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function stCopy(src){ var c = stNewCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; }
function stLoadFile(file, maxSide){
  return new Promise(function(resolve, reject){
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function(){
      var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, (maxSide || ST_MAX_SIDE) / Math.max(w, h)), c = stNewCanvas(w * s, h * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c);
    };
    img.onerror = function(){ URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
function stRotate(src, dir){
  var c = stNewCanvas(src.height, src.width), x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate((dir < 0 ? -1 : 1) * Math.PI / 2); x.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
function stFlip(src){ var c = stNewCanvas(src.width, src.height), x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }
/* centred crop to a width:height ratio, for example 1 for a square or 16 / 9 */
function stCrop(src, ratio){
  var w = src.width, h = src.height, cw = w, ch = h;
  if(w / h > ratio) cw = h * ratio; else ch = w / ratio;
  cw = Math.round(cw); ch = Math.round(ch);
  var c = stNewCanvas(cw, ch); c.getContext('2d').drawImage(src, Math.round((w - cw) / 2), Math.round((h - ch) / 2), cw, ch, 0, 0, cw, ch); return c;
}
function stResize(src, maxSide){
  var s = Math.min(1, maxSide / Math.max(src.width, src.height)); if(s >= 1) return stCopy(src);
  var c = stNewCanvas(src.width * s, src.height * s); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}
/* brightness and contrast, both from minus 100 to 100 */
function stAdjust(src, bright, contrast){
  var c = stCopy(src), x = c.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  var b = (Number(bright) || 0) * 2.55, k = Number(contrast) || 0, f = (259 * (k + 255)) / (255 * (259 - k));
  for(var i = 0; i < d.length; i += 4){
    for(var j = 0; j < 3; j++){ var v = (d[i + j] - 128) * f + 128 + b; d[i + j] = v < 0 ? 0 : v > 255 ? 255 : v; }
  }
  x.putImageData(id, 0, 0); return c;
}
function stGray(src){
  var c = stCopy(src), x = c.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  for(var i = 0; i < d.length; i += 4){ var g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; d[i] = d[i + 1] = d[i + 2] = g; }
  x.putImageData(id, 0, 0); return c;
}
function stWrap(x, text, maxW){
  var words = String(text || '').split(/\s+/).filter(Boolean), lines = [], cur = '';
  words.forEach(function(w){ var t = cur ? cur + ' ' + w : w; if(cur && x.measureText(t).width > maxW){ lines.push(cur); cur = w; } else cur = t; });
  if(cur) lines.push(cur); return lines;
}
/* writes text on a picture with an outline so it can be read on any background. size is a share of the picture width */
function stText(src, text, sizePct, color, pos){
  var c = stCopy(src), x = c.getContext('2d'), px = Math.max(10, Math.round(c.width * (sizePct || 8) / 100));
  x.font = '800 ' + px + 'px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  var lines = stWrap(x, text, c.width * 0.9).slice(0, 6), lh = px * 1.2, total = lines.length * lh, y0;
  y0 = pos === 'top' ? px * 0.8 + lh / 2 : pos === 'middle' ? (c.height - total) / 2 + lh / 2 : c.height - px * 0.8 - total + lh / 2;
  var fill = color === 'black' ? '#111' : color === 'gold' ? '#F2B529' : color === 'red' ? '#E5484D' : '#fff', edge = color === 'black' ? '#fff' : '#000';
  lines.forEach(function(l, i){ var y = y0 + i * lh; x.lineWidth = Math.max(2, px / 7); x.strokeStyle = edge; x.strokeText(l, c.width / 2, y); x.fillStyle = fill; x.fillText(l, c.width / 2, y); });
  return c;
}
function stLogo(src, corner){
  return new Promise(function(resolve){
    var lg = State.settings.logoDataUrl; if(!lg) return resolve(stCopy(src));
    var img = new Image();
    img.onload = function(){
      var c = stCopy(src), x = c.getContext('2d'), w = c.width * 0.2, h = w * img.naturalHeight / img.naturalWidth, m = c.width * 0.03;
      var px = /left/.test(corner || '') ? m : c.width - w - m, py = /top/.test(corner || '') ? m : c.height - h - m;
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px - m / 2, py - m / 2, w + m, h + m); x.drawImage(img, px, py, w, h); resolve(c);
    };
    img.onerror = function(){ resolve(stCopy(src)); };
    img.src = lg;
  });
}
/* shrinks the text until it fits the width, then wraps it onto at most two lines */
function stFit(x, text, maxW, startPx, minPx, weight){
  var px = startPx, lines;
  for(; px >= minPx; px -= 4){ x.font = (weight || 800) + ' ' + px + 'px system-ui, Arial, sans-serif'; if(x.measureText(text).width <= maxW){ return { px:px, lines:[text] }; } }
  x.font = (weight || 800) + ' ' + minPx + 'px system-ui, Arial, sans-serif'; lines = stWrap(x, text, maxW).slice(0, 2); return { px:minPx, lines:lines };
}
/* kind 'tag' (landscape price tag) or 'poster' (portrait, for printing or social media); f = { name, price, line, shop, color, photo } */
function stTemplate(kind, f){
  var poster = kind === 'poster', W = poster ? 1080 : 1200, H = poster ? 1350 : 800, c = stNewCanvas(W, H), x = c.getContext('2d');
  var base = ST_COLORS[f.color] || ST_COLORS.green;
  var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, base); g.addColorStop(1, '#000'); x.fillStyle = base; x.fillRect(0, 0, W, H); x.globalAlpha = 0.35; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
  var top = 0;
  if(poster && f.photo){
    var ph = Math.round(H * 0.5), s = Math.max(W / f.photo.width, ph / f.photo.height), sw = W / s, sh = ph / s;
    x.drawImage(f.photo, (f.photo.width - sw) / 2, (f.photo.height - sh) / 2, sw, sh, 0, 0, W, ph); top = ph;
  }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  var area = H - top - 90, maxW = W * 0.86, hasPrice = !!String(f.price || '').trim(), hasLine = !!String(f.line || '').trim();
  var name = stFit(x, String(f.name || '').trim() || tr('Product name'), maxW, poster ? 96 : 120, 48);
  var pr = hasPrice ? stFit(x, String(f.price).trim(), maxW, poster ? 220 : 260, 90) : null, ln = hasLine ? stFit(x, String(f.line).trim(), maxW, 54, 30, 600) : null;
  var total = name.lines.length * name.px * 1.1 + (pr ? pr.px * 1.05 : 0) + (ln ? ln.px * 1.5 + (ln.lines.length - 1) * ln.px * 1.2 : 0);
  var y = top + Math.max(10, (area - total) / 2) + name.px * 0.85;
  x.font = '800 ' + name.px + 'px system-ui, Arial, sans-serif';
  name.lines.forEach(function(l, i){ x.fillText(l, W / 2, y + i * name.px * 1.1); });
  y += (name.lines.length - 1) * name.px * 1.1;
  if(pr){ y += pr.px * 1.05; x.font = '900 ' + pr.px + 'px system-ui, Arial, sans-serif'; x.fillStyle = '#F2B529'; x.fillText(pr.lines[0], W / 2, y); x.fillStyle = '#fff'; }
  if(ln){ y += ln.px * 1.5; x.font = '600 ' + ln.px + 'px system-ui, Arial, sans-serif'; ln.lines.forEach(function(l, i){ x.fillText(l, W / 2, y + i * ln.px * 1.2); }); }
  var shop = String(f.shop || '').trim();
  if(shop){ x.font = '700 34px system-ui, Arial, sans-serif'; x.globalAlpha = 0.9; x.fillText(shop, W / 2, H - 34); x.globalAlpha = 1; }
  return c;
}
function stPriceRows(){
  return (State.products || []).filter(function(p){ return p && p.name && Number(p.sellPrice) > 0 && p.active !== false && !p.archived; })
    .sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).map(function(p){ return { name:String(p.name), price:Number(p.sellPrice) }; });
}
function buildPriceListPdf(){
  var C = getJsPDF(), doc = newPdfDoc(C, { unit:'mm', format:'a4' }), h = drawDocHeader(doc), y = h.y + 4, rows = stPriceRows();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(20, 30, 26); doc.text(tr('Price list'), h.margin, y); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90, 100, 95); doc.text(fmtDateNice(new Date()), h.margin, y); y += 8;
  doc.setFontSize(11);
  rows.forEach(function(r){
    if(y > h.limit){ doc.addPage(); y = pdTop(doc, 16); doc.setFont('helvetica', 'normal'); doc.setFontSize(11); }
    doc.setTextColor(20, 30, 26); doc.text(doc.splitTextToSize(r.name, h.contentW - 38)[0], h.margin, y); doc.text(fmtMoney(r.price), h.margin + h.contentW, y, { align:'right' });
    doc.setDrawColor(225, 232, 228); doc.line(h.margin, y + 1.8, h.margin + h.contentW, y + 1.8); y += 7;
  });
  return doc;
}

function openStudioSheet(opts){
  opts = opts || {};
  var S = { cv:null, undo:[], tpl:opts.tpl || '', f:{ name:opts.name || '', price:opts.price || '', line:opts.line || '', color:'green', usePhoto:false } };
  var hasLogo = !!State.settings.logoDataUrl;
  var sel = function(id, list){ return '<select id="' + id + '" class="input" style="flex:1;min-width:0;">' + list.map(function(o){ return '<option value="' + o[0] + '">' + esc(tr(o[1])) + '</option>'; }).join('') + '</select>'; };
  var btn = function(id, label, cls){ return '<button class="btn ' + (cls || 'btn-ghost') + '" id="' + id + '" type="button" style="flex:1;min-width:120px;">' + esc(tr(label)) + '</button>'; };
  var row = function(inner){ return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;align-items:center;">' + inner + '</div>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Pesa Studio') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Edit a picture or make a price tag or poster. Everything is done on this device and nothing is uploaded. Download the result when you are happy.') + '</div>' +
    '<div id="stStage" style="text-align:center;margin:8px 0;"><canvas id="stCv" style="max-width:100%;max-height:46vh;border-radius:8px;background:#e8eeea;display:none;"></canvas><div id="stEmpty" style="padding:26px 10px;color:var(--text-muted);">' + esc(tr('Open a photo, or start with a price tag or a poster.')) + '</div></div>' +
    row(btn('stOpen', 'Open a photo', 'btn-primary') + btn('stTag', 'Price tag') + btn('stPoster', 'Poster') + btn('stUndo', 'Undo')) +
    '<input type="file" id="stFile" accept="image/*" style="display:none;">' +
    '<div id="stTplBox" style="display:none;"><div class="section-title">' + tr('Price tag or poster words') + '</div>' +
      '<div class="field"><label>' + tr('Product or headline') + '</label><input id="stName" type="text" autocomplete="off"></div>' +
      '<div class="field"><label>' + tr('Price') + '</label><input id="stPrice" type="text" autocomplete="off"></div>' +
      '<div class="field"><label>' + tr('Extra line') + '</label><input id="stLine" type="text" autocomplete="off" placeholder="' + esc(tr('For example: Special this week')) + '"></div>' +
      row(sel('stColor', [['green', 'Green'], ['navy', 'Navy'], ['red', 'Red'], ['black', 'Black'], ['gold', 'Gold']]) + '<label class="check" style="display:flex;gap:6px;align-items:center;flex:1;"><input id="stUsePh" type="checkbox"> ' + esc(tr('Use my photo on a poster')) + '</label>') + '</div>' +
    '<div id="stTools" style="display:none;"><div class="section-title">' + tr('Change the picture') + '</div>' +
      row(btn('stRotL', 'Rotate left') + btn('stRotR', 'Rotate right') + btn('stFlip', 'Flip') + btn('stGray', 'Black and white')) +
      row(sel('stRatio', [['1', 'Square'], ['1.3333', '4 by 3'], ['1.7778', '16 by 9'], ['0.5625', '9 by 16 story'], ['0.75', '3 by 4']]) + btn('stCrop', 'Crop')) +
      row(sel('stSize', [['800', 'Small, 800 wide'], ['1200', 'Medium, 1200 wide'], ['1600', 'Large, 1600 wide']]) + btn('stResize', 'Make this size')) +
      '<div class="field"><label>' + tr('Brightness') + '</label><input id="stBr" type="range" min="-60" max="60" value="0" style="width:100%;"></div>' +
      '<div class="field"><label>' + tr('Contrast') + '</label><input id="stCo" type="range" min="-60" max="60" value="0" style="width:100%;"></div>' + row(btn('stAdj', 'Apply brightness and contrast')) +
      '<div class="field"><label>' + tr('Words on the picture') + '</label><input id="stTxt" type="text" autocomplete="off"></div>' +
      row(sel('stTSize', [['5', 'Small'], ['8', 'Medium'], ['12', 'Large']]) + sel('stTCol', [['white', 'White'], ['black', 'Black'], ['gold', 'Gold'], ['red', 'Red']]) + sel('stTPos', [['bottom', 'Bottom'], ['middle', 'Middle'], ['top', 'Top']])) +
      row(btn('stAddTxt', 'Add words') + (hasLogo ? btn('stAddLogo', 'Add my logo') : '')) + '</div>' +
    '<div id="stOut" style="display:none;">' + row(btn('stPng', 'Download picture', 'btn-primary') + btn('stJpg', 'Download as JPG') + btn('stShare', 'Share')) + '</div>' +
    '<div id="stMsg" class="note" style="min-height:20px;"></div><div class="actions"><button class="btn btn-ghost btn-block" id="stX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html), $ = function(id){ return ov.querySelector('#' + id); }, msg = $('stMsg');
  function say(t){ msg.textContent = tr(t); }
  function paint(){
    var cv = $('stCv'), has = !!S.cv; cv.style.display = has ? 'inline-block' : 'none'; $('stEmpty').style.display = has ? 'none' : 'block';
    $('stTools').style.display = S.cv && !S.tpl ? 'block' : 'none'; $('stOut').style.display = has ? 'block' : 'none'; $('stTplBox').style.display = S.tpl ? 'block' : 'none';
    if(has){ cv.width = S.cv.width; cv.height = S.cv.height; cv.getContext('2d').drawImage(S.cv, 0, 0); }
  }
  function push(){ if(S.cv){ S.undo.push(stCopy(S.cv)); if(S.undo.length > ST_UNDO) S.undo.shift(); } }
  function set(c){ push(); S.cv = c; paint(); }
  var photo = null;
  function draw(){
    S.f.name = $('stName').value; S.f.price = $('stPrice').value; S.f.line = $('stLine').value; S.f.color = $('stColor').value;
    S.cv = stTemplate(S.tpl, { name:S.f.name, price:S.f.price, line:S.f.line, color:S.f.color, shop:senderIdentity().name, photo:(S.tpl === 'poster' && $('stUsePh').checked) ? photo : null }); paint();
  }
  function startTpl(kind){ S.tpl = kind; $('stName').value = S.f.name; $('stPrice').value = S.f.price; $('stLine').value = S.f.line; draw(); say(kind === 'tag' ? 'Price tag ready. Change the words below to update it.' : 'Poster ready. Change the words below to update it.'); }
  ['stName', 'stPrice', 'stLine'].forEach(function(id){ $(id).addEventListener('input', draw); }); $('stColor').addEventListener('change', draw); $('stUsePh').addEventListener('change', draw);
  $('stOpen').addEventListener('click', function(){ $('stFile').click(); });
  $('stFile').addEventListener('change', function(){
    var f = $('stFile').files && $('stFile').files[0]; if(!f) return; say('Opening the photo');
    stLoadFile(f, ST_MAX_SIDE).then(function(c){ photo = c; S.tpl = ''; S.undo = []; S.cv = c; paint(); say('Photo opened. Pick what to change.'); }, function(){ say('That file is not a picture Pesa can read. Choose a JPG or PNG photo.'); });
    $('stFile').value = '';
  });
  $('stTag').addEventListener('click', function(){ startTpl('tag'); });
  $('stPoster').addEventListener('click', function(){ startTpl('poster'); });
  $('stUndo').addEventListener('click', function(){ if(S.tpl){ say('Change the words to update it.'); return; } var u = S.undo.pop(); if(!u){ say('Nothing to undo.'); return; } S.cv = u; paint(); say('Undone.'); });
  function need(fn){ return function(){ if(!S.cv || S.tpl) return; fn(); }; }
  $('stRotL').addEventListener('click', need(function(){ set(stRotate(S.cv, -1)); }));
  $('stRotR').addEventListener('click', need(function(){ set(stRotate(S.cv, 1)); }));
  $('stFlip').addEventListener('click', need(function(){ set(stFlip(S.cv)); }));
  $('stGray').addEventListener('click', need(function(){ set(stGray(S.cv)); }));
  $('stCrop').addEventListener('click', need(function(){ set(stCrop(S.cv, parseFloat($('stRatio').value) || 1)); say('Cropped.'); }));
  $('stResize').addEventListener('click', need(function(){ set(stResize(S.cv, parseInt($('stSize').value, 10) || 1200)); say('Resized. A picture is only made smaller, never larger.'); }));
  $('stAdj').addEventListener('click', need(function(){ set(stAdjust(S.cv, $('stBr').value, $('stCo').value)); $('stBr').value = 0; $('stCo').value = 0; say('Applied.'); }));
  $('stAddTxt').addEventListener('click', need(function(){ var t = $('stTxt').value.trim(); if(!t){ say('Type the words first.'); return; } set(stText(S.cv, t, parseInt($('stTSize').value, 10), $('stTCol').value, $('stTPos').value)); $('stTxt').value = ''; say('Words added.'); }));
  var lg = $('stAddLogo'); if(lg) lg.addEventListener('click', need(function(){ stLogo(S.cv, 'bottom right').then(function(c){ set(c); say('Logo added.'); }); }));
  function out(type, name){
    if(!S.cv) return; S.cv.toBlob(function(b){ if(!b){ say('The picture could not be saved.'); return; } saveBlobFile(name, b).then(function(ok){ if(ok) toast(tr('Saved')); }); }, type, 0.9);
  }
  $('stPng').addEventListener('click', function(){ out('image/png', 'pesa-picture-' + todayKey() + '.png'); });
  $('stJpg').addEventListener('click', function(){ out('image/jpeg', 'pesa-picture-' + todayKey() + '.jpg'); });
  $('stShare').addEventListener('click', function(){
    if(!S.cv) return;
    S.cv.toBlob(function(b){
      try{ var file = new File([b], 'pesa-picture-' + todayKey() + '.png', { type:'image/png' });
        if(navigator.canShare && navigator.canShare({ files:[file] })){ navigator.share({ files:[file], title:senderIdentity().name }).catch(function(){}); return; } }catch(e){}
      say('Sharing is not available here. Use Download picture instead.');
    }, 'image/png');
  });
  $('stX').addEventListener('click', closeModal);
  paint(); if(S.tpl) startTpl(S.tpl);
}

/* the assistant's instant rules for pictures and the price list; returns a reply or null */
function docStudioRequest(t){
  var q = String(t || '').trim().replace(/[?!.]+$/, ''), l = q.toLowerCase(), m;
  if(/^(how|where|what|why|when|can i|explain|tell me|show me how)\b/.test(l)) return null;
  if(/^(please\s+|can you\s+|could you\s+)?(generate|draw|paint|create|make|design)\s+(me\s+)?(an?\s+|the\s+)?(ai\s+)?(new\s+)?(image|picture|photo|art|artwork|illustration|painting)s?\s+(of|with|showing|for)\b/.test(l))
    return { text:'I cannot draw new pictures from a description yet. I can show you pictures from the web (ask: show me pictures of something), edit your own photos, or make a price tag or poster. Say open the photo editor to start.' };
  if(/^(please\s+|can you\s+|could you\s+)?(open\s+)?(the\s+|my\s+)?(photo|image|picture)\s+editor$|^(please\s+)?(open\s+)?(pesa\s+)?studio$|^(please\s+|can you\s+|could you\s+)?(edit|crop|resize|rotate|brighten|enhance|touch up|fix|open)\s+(a\s+|an\s+|the\s+|my\s+|this\s+)?(photo|picture|image|pic)s?$/.test(l))
    return { text:'Opening Pesa Studio. Open a photo there to crop, rotate, brighten, add words or your logo.', open:true, run:function(){ openStudioSheet(); } };
  if((m = l.match(/^(?:please\s+|can you\s+|could you\s+)?(?:(?:make|create|design|print|do|prepare|i need|i want)\s+)?(?:me\s+)?(?:an?\s+|the\s+)?(price\s*(?:tag|label|ticket)|shelf\s*(?:tag|label)|poster|flyer|promo(?:tion)?\s+(?:image|picture|graphic)|social\s+(?:media\s+)?(?:post|image))s?(?:\s+(?:for|of|about)\s+(.+))?$/))){
    var kind = /price|shelf/.test(m[1]) ? 'tag' : 'poster', raw = (m[2] || '').trim(), found = raw ? docFindProducts(raw) : [], p = found.length === 1 ? found[0] : null;
    var o = { tpl:kind, name:p ? p.name : raw.replace(/\b\w/g, function(x){ return x.toUpperCase(); }), price:p && Number(p.sellPrice) > 0 ? fmtMoney(p.sellPrice) : '' };
    return { text:'Opening Pesa Studio with a ' + (kind === 'tag' ? 'price tag' : 'poster') + (p ? ' for ' + p.name + ' at ' + fmtMoney(p.sellPrice) : (raw ? ' for ' + raw : '')) + '. You can change every word there.', open:true, run:function(){ openStudioSheet(o); } };
  }
  if(/^(?:please\s+|can you\s+|could you\s+)?(?:(?:make|create|prepare|print|generate|download|give me|i need|i want)\s+)?(?:me\s+)?(?:an?\s+|the\s+|my\s+)?(?:price\s*list|list of prices)(?:\s+pdf)?$/.test(l)){
    var n = stPriceRows().length;
    if(!n) return { text:'You have no products with a selling price yet, so there is nothing to list.' };
    return { text:'Make a price list of your ' + n + ' products with a selling price?', confirm:function(){
      setTimeout(function(){ closeModal(); setTimeout(function(){ openRecordDocSheet(tr('Price list'), fmtDateNice(new Date()) + ' · ' + n + ' ' + tr('products'), function(){ return buildPriceListPdf(); }, 'price-list-' + todayKey() + '.pdf'); }, 250); }, 300);
      return 'Opening the price list.';
    } };
  }
  return null;
}

/* ============================== PESA AD MAKER: adverts, posters and social posts for the Pesa app, built from the website slides ==============================
 * The phone pictures are the screens already on the Pesa website (site/img). Everything is drawn on this device. The words are plain and
 * factual: no prices are invented, nothing says Pesa is approved, accredited or fully secure. The owner reads it before posting. */
var ST_AD_SCREENS = [
  ['ph-03_dashboard', 'Dashboard', 'Know what your shop earned today.', ['Sales, stock and profit in one app', 'Phone, tablet and computer', 'Made in Namibia'], /dashboard|overview|earned/],
  ['ph-04_sell', 'Selling', 'Sell in seconds.', ['Tap a product or scan it', 'Cash, card, mobile wallet or credit', 'Receipt by print, email or WhatsApp'], /\b(?:sell|selling|till|sale|sales)\b/],
  ['ph-06_cart', 'Cart', 'Every sale worked out for you.', ['Change worked out', 'Discounts at the till', 'Split payments'], /\b(?:cart|basket)\b/],
  ['ph-07_charge', 'Charge', 'Take the payment. Done.', ['Cash, card, wallet or credit', 'Receipt in one tap', 'Works even when the internet drops'], /\b(?:charge|payment|pay)\b/],
  ['ph-08_stock', 'Stock', 'Stock that counts itself.', ['Every sale lowers stock', 'Low stock warnings', 'A suggested reorder list'], /\b(?:stock|inventory)\b/],
  ['ph-19_stock_expiry', 'Expiry', 'Keep an eye on expiry dates.', ['Expiry dates in one place', 'A suggested reorder list', 'Wastage records'], /expir/],
  ['ph-10_credit', 'Credit', 'Know who owes you.', ['A balance for every customer', 'Part payments and credit limits', 'Remind on WhatsApp in one tap'], /\b(?:credit|owe|owing)\b/],
  ['ph-20_debtors', 'Debtors', 'Chase debts the easy way.', ['Debts grouped by age', 'Reminders in one tap', 'Download the list'], /\bdebt/],
  ['ph-17_end_of_day', 'End of day', 'Close your day with confidence.', ['Takings and cash at a glance', 'Top sellers', 'A summary you can send'], /end of day|close|takings/],
  ['ph-33_accountant', 'Books', 'Your books, sorted.', ['Trial balance and profit and loss', 'Download as PDF or CSV', 'Made to hand to your accountant'], /\b(?:books?|accountant|accounts|profit)\b/],
  ['ph-34_vat', 'VAT', 'VAT working made easier.', ['A VAT working summary for your accountant', 'Rates and history kept', 'Tax wording is to be confirmed with the relevant authorities'], /vat|tax/],
  ['ph-40_staff_performance', 'Team', 'See who sold what.', ['Own PIN for every person', 'Sales per person', 'Bonus goals'], /\b(?:staff|team|employees?|cashiers?)\b/],
  ['ph-43_branch_dashboard', 'Branches', 'From one counter to many branches.', ['Branch dashboard', 'Stock transfers between branches', 'One owner view'], /branch/],
  ['ph-45_channels', 'Online', 'Sell online too.', ['A customer order page', 'Orders read into the cart', 'Your price list, always current'], /online|channel|shop page|order page/]
];
var ST_AD_FORMATS = { square:{ w:1080, h:1080, name:'Square post' }, story:{ w:1080, h:1920, name:'Story' }, poster:{ w:1240, h:1754, name:'A4 poster' }, banner:{ w:1200, h:628, name:'Facebook banner' } };
var _stAdImgs = {};
function stAdImage(url){
  return new Promise(function(resolve){
    if(_stAdImgs[url]) return resolve(_stAdImgs[url] === 'x' ? null : _stAdImgs[url]);
    var im = new Image(); im.onload = function(){ _stAdImgs[url] = im; resolve(im); }; im.onerror = function(){ _stAdImgs[url] = 'x'; resolve(null); }; im.src = url;
  });
}
function stAdRound(x, a, b, w, h, r){ x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
/* f = { fmt, headline, sub, bullets[], cta, site, contact }, shot / icon / qr are loaded images or null */
function stAdTemplate(f, shot, icon, qr, me){
  var F = ST_AD_FORMATS[f.fmt] || ST_AD_FORMATS.square, W = F.w, H = F.h, c = stNewCanvas(W, H), x = c.getContext('2d'), wide = W >= H;
  var g = x.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, '#0F8A66'); g.addColorStop(0.55, '#0B5D46'); g.addColorStop(1, '#03281D'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = 0.16; x.fillStyle = '#F2B529'; x.beginPath(); x.arc(wide ? W * 0.82 : W * 0.85, wide ? H * 0.2 : H * 0.62, Math.min(W, H) * 0.42, 0, 7); x.fill(); x.globalAlpha = 0.08; x.fillStyle = '#fff'; x.beginPath(); x.arc(W * 0.05, H * 0.95, Math.min(W, H) * 0.38, 0, 7); x.fill(); x.globalAlpha = 1;
  var m = Math.round(Math.min(W, H) * 0.06), tw = wide ? W * 0.5 - m : W - m * 2, tx = m, y = m;
  var ih = Math.round(Math.min(W, H) * (wide ? 0.11 : 0.07));
  if(icon){ stAdRound(x, tx, y, ih, ih, ih * 0.22); x.save(); x.clip(); x.drawImage(icon, tx, y, ih, ih); x.restore(); }
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '900 ' + Math.round(ih * 0.62) + 'px system-ui, Arial, sans-serif'; x.fillText('Pesa', tx + (icon ? ih * 1.25 : 0), y + ih * 0.52);
  y += ih + m * 0.7;
  var hp = Math.round(Math.min(W, H) * (wide ? 0.085 : 0.078) * (me && me.img && wide ? 0.82 : 1)), lines;
  for(; hp > 30; hp -= 3){ x.font = '900 ' + hp + 'px system-ui, Arial, sans-serif'; lines = stWrap(x, f.headline, tw); if(lines.length <= (wide ? 4 : 3)) break; }
  x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; lines.forEach(function(l, i){ x.fillText(l, tx, y + hp * (i + 0.9)); }); y += hp * (lines.length + 0.25);
  if(f.sub){ var sp = Math.round(hp * 0.42); x.font = '700 ' + sp + 'px system-ui, Arial, sans-serif'; x.fillStyle = '#F2B529'; stWrap(x, f.sub, tw).slice(0, 2).forEach(function(l, i){ x.fillText(l, tx, y + sp * (i + 1)); }); y += sp * 2.1; }
  // bottom block first (button, website, contact), then the points above it, then the phone in the space that is left
  var cb = Math.round(Math.min(W, H) * (f.fmt === 'banner' ? 0.085 : 0.062)), cty = H - m * 0.9 - cb * 2.15, cx = tx, md = me && me.img ? Math.round(Math.min(W, H) * (f.fmt === 'banner' ? 0.1 : 0.095)) : 0, cap = md ? md + m * 0.45 : 0;
  var bl = (f.bullets || []).filter(Boolean).slice(0, 3), by = y + hp * 0.2, bs = Math.round(hp * 0.46), wrapped, bulletsH;
  for(; bs >= 18; bs -= 2){
    x.font = '600 ' + bs + 'px system-ui, Arial, sans-serif'; bulletsH = 0;
    wrapped = bl.map(function(b2){ var w = stWrap(x, b2, tw - bs * 1.6); bulletsH += w.length * bs * 1.25 + bs * 0.5; return w; });
    if(by + bulletsH <= cty - cap - m * 0.35) break;
  }
  wrapped.forEach(function(w, i){
    x.fillStyle = '#F2B529'; x.beginPath(); x.arc(tx + bs * 0.45, by + bs * 0.62, bs * 0.42, 0, 7); x.fill(); x.strokeStyle = '#0B5D46'; x.lineWidth = Math.max(3, bs * 0.12); x.beginPath(); x.moveTo(tx + bs * 0.27, by + bs * 0.62); x.lineTo(tx + bs * 0.4, by + bs * 0.77); x.lineTo(tx + bs * 0.65, by + bs * 0.45); x.stroke();
    x.fillStyle = '#fff'; x.font = '600 ' + bs + 'px system-ui, Arial, sans-serif'; x.textBaseline = 'alphabetic'; w.forEach(function(l, j){ x.fillText(l, tx + bs * 1.3, by + bs * (j + 1) * 1.15 - bs * 0.1); }); by += w.length * bs * 1.25 + bs * 0.5;
  });
  // the phone
  var qs = (f.fmt === 'banner') ? 0 : Math.round(Math.min(W, H) * 0.13), ph, pw, px, py;
  if(wide){ py = m * 0.8; ph = (qs ? H - m * 0.9 - qs - 24 : H - m * 1.8) - py; }
  else { var top2 = by + m * 0.3, bot2 = cty - cap - m * 0.5; ph = Math.min(H * 0.52, bot2 - top2); py = top2 + (bot2 - top2 - ph) / 2; }
  pw = shot ? ph * shot.width / shot.height : ph * 0.5; px = wide ? W - pw - m * 0.9 : (W - pw) / 2;
  if(shot){ x.save(); x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = Math.round(ph * 0.05); x.shadowOffsetY = Math.round(ph * 0.02); x.drawImage(shot, px, py, pw, ph); x.restore(); }
  else { x.save(); x.fillStyle = 'rgba(255,255,255,0.12)'; stAdRound(x, px, py, pw, ph, pw * 0.1); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 ' + Math.round(pw * 0.08) + 'px system-ui, Arial, sans-serif'; x.fillText('Pesa', px + pw / 2, py + ph / 2); x.restore(); }
  // the person in the advert: a round picture with their name
  if(md){
    var sy = cty - md - m * 0.3, sw2 = wide ? tw : W - m * 2;
    x.fillStyle = 'rgba(0,0,0,0.28)'; stAdRound(x, tx, sy, sw2, md, md / 2); x.fill();
    x.save(); x.beginPath(); x.arc(tx + md / 2, sy + md / 2, md / 2, 0, 7); x.clip(); var iw = me.img.width, ih2 = me.img.height, sq = Math.min(iw, ih2); x.drawImage(me.img, (iw - sq) / 2, (ih2 - sq) / 3, sq, sq, tx, sy, md, md); x.restore();
    x.strokeStyle = '#F2B529'; x.lineWidth = Math.max(3, md * 0.04); x.beginPath(); x.arc(tx + md / 2, sy + md / 2, md / 2 - 1, 0, 7); x.stroke();
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '800 ' + Math.round(md * 0.3) + 'px system-ui, Arial, sans-serif'; x.fillText(String(me.name || '').slice(0, 40), tx + md * 1.25, sy + md * 0.38);
    if(me.title){ x.fillStyle = '#F2B529'; x.font = '600 ' + Math.round(md * 0.23) + 'px system-ui, Arial, sans-serif'; x.fillText(String(me.title).slice(0, 50), tx + md * 1.25, sy + md * 0.68); }
  }
  // call to action, contact and the QR code
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = '900 ' + Math.round(cb * 0.5) + 'px system-ui, Arial, sans-serif';
  var ctaTxt = f.cta || 'Start with Pesa', cw = x.measureText(ctaTxt).width + cb * 0.9;
  x.fillStyle = '#F2B529'; stAdRound(x, cx, cty, cw, cb, cb / 2); x.fill(); x.fillStyle = '#10261D'; x.fillText(ctaTxt, cx + cb * 0.45, cty + cb / 2 + 2);
  var lines2 = [f.site, f.contact].filter(Boolean), ls = Math.round(cb * 0.36); x.fillStyle = '#E6F4EE'; x.font = '600 ' + ls + 'px system-ui, Arial, sans-serif';
  lines2.forEach(function(l, i){ x.fillText(l, cx, cty + cb + ls * (i + 1.1) + 6); });
  if(qr && qs){ var qx = W - m - qs, qy = H - m * 0.9 - qs; x.fillStyle = '#fff'; stAdRound(x, qx - 8, qy - 8, qs + 16, qs + 16, 12); x.fill(); x.drawImage(qr, qx, qy, qs, qs); }
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.textAlign = 'center'; x.font = '600 ' + Math.round(Math.min(W, H) * 0.021) + 'px system-ui, Arial, sans-serif'; x.fillText(tr('Your Mula, Your Pride') + '  ·  Mula Pride Technologies, Namibia', W / 2, H - m * 0.35);
  return c;
}
function stAdCaption(f){
  var l = [f.headline, ''].concat((f.bullets || []).filter(Boolean).map(function(b){ return '• ' + b; }));
  l.push('', (f.cta || 'Start with Pesa') + (f.site ? ': ' + f.site : ''), f.contact ? 'WhatsApp: ' + f.contact : '', '', 'Pesa, your Mula, your pride.', '#Pesa #Namibia #SmallBusiness #RetailApp #Windhoek');
  return l.filter(function(x, i){ return x !== '' || (l[i - 1] !== ''); }).join('\n');
}
function openAdSheet(opts){
  opts = opts || {};
  var idx = Math.max(0, ST_AD_SCREENS.findIndex(function(s){ return s[0] === opts.screen; })), fmt = ST_AD_FORMATS[opts.fmt] ? opts.fmt : 'square';
  var site = String(PESA_PUBLIC_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), contact = '+264 83 676 8512';
  var S = { cv:null, me:null };
  var sel = function(id, list, cur){ return '<select id="' + id + '" class="input" style="flex:1;min-width:0;">' + list.map(function(o){ return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(tr(o[1])) + '</option>'; }).join('') + '</select>'; };
  var fld = function(id, label, val){ return '<div class="field"><label>' + tr(label) + '</label><input id="' + id + '" type="text" autocomplete="off" value="' + esc(val || '') + '"></div>'; };
  var btn = function(id, label, cls){ return '<button class="btn ' + (cls || 'btn-ghost') + '" id="' + id + '" type="button" style="flex:1;min-width:120px;">' + esc(tr(label)) + '</button>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Pesa Ad Maker') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Adverts, posters and social posts for the Pesa app, made from the app screens on the Pesa website. Read the words before you post. Do not add claims you cannot prove.') + '</div>' +
    '<div style="text-align:center;margin:8px 0;"><canvas id="adCv" style="max-width:100%;max-height:50vh;border-radius:8px;background:#0B5D46;"></canvas></div>' +
    '<div style="display:flex;gap:6px;margin:6px 0;">' + sel('adScreen', ST_AD_SCREENS.map(function(s, i){ return [i, s[1]]; }), idx) + sel('adFmt', Object.keys(ST_AD_FORMATS).map(function(k){ return [k, ST_AD_FORMATS[k].name]; }), fmt) + '</div>' +
    fld('adHead', 'Headline', ST_AD_SCREENS[idx][2]) + fld('adSub', 'Line under the headline', 'Your Mula, Your Pride.') +
    fld('adB1', 'Point one', ST_AD_SCREENS[idx][3][0]) + fld('adB2', 'Point two', ST_AD_SCREENS[idx][3][1]) + fld('adB3', 'Point three', ST_AD_SCREENS[idx][3][2]) +
    fld('adCta', 'Button words', 'Start with Pesa') + fld('adSite', 'Website', site) + fld('adContact', 'WhatsApp or phone', contact) +
    '<div class="section-title">' + tr('Your picture in the advert') + '</div>' +
    fld('adMeName', 'Name under the picture', (State.session && State.session.name) || '') + fld('adMeTitle', 'Title', (function(){ try{ return secRoleNow() === 'owner' ? 'Founder' : ''; }catch(e){ return ''; } })()) +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;">' + btn('adPhoto', 'Add my picture') + btn('adPhotoX', 'Take my picture out') + '</div><input type="file" id="adPhotoFile" accept="image/*" style="display:none;">' +
    '<div class="field"><label>' + tr('Caption for the post') + '</label><textarea id="adCap" rows="7" style="width:100%;"></textarea></div>' +
    (aiReady() ? '<div class="field"><label>' + tr('Ask Blaze to rewrite the caption') + '</label><input id="adChg" type="text" autocomplete="off" placeholder="' + esc(tr('For example: shorter and friendlier, for Facebook')) + '"></div><div style="display:flex;gap:6px;margin:6px 0;">' + btn('adChgGo', 'Rewrite it') + '</div>' : '') +
    '<div class="section-title">' + tr('Video') + '</div><div style="display:flex;gap:6px;margin:6px 0;align-items:center;">' + sel('adVidN', [[3, '3 screens'], [5, '5 screens'], [8, '8 screens']], 5) + btn('adVid', 'Make a video') + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;">' + btn('adPng', 'Download picture', 'btn-primary') + btn('adShare', 'Share') + btn('adCopy', 'Copy caption') + btn('adNext', 'Next screen') + '</div>' +
    '<div id="adMsg" class="note" style="min-height:20px;"></div><div class="actions"><button class="btn btn-ghost btn-block" id="adX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html), $ = function(id){ return ov.querySelector('#' + id); }, tok = 0;
  try{ var _ph = localStorage.getItem('pesa_ad_photo'); if(_ph){ var _im = new Image(); _im.onload = function(){ S.me = _im; draw(); }; _im.src = _ph; } }catch(e){}
  function vals(){ return { fmt:$('adFmt').value, headline:$('adHead').value, sub:$('adSub').value, bullets:[$('adB1').value, $('adB2').value, $('adB3').value], cta:$('adCta').value, site:$('adSite').value, contact:$('adContact').value }; }
  function draw(){
    var my = ++tok, f = vals(), sc = ST_AD_SCREENS[parseInt($('adScreen').value, 10) || 0];
    Promise.all([stAdImage(new URL('site/img/' + sc[0] + '.webp', location.href).href), stAdImage(new URL('icon-192.png', location.href).href), stAdImage(new URL('site/img/qr-app.svg', location.href).href)]).then(function(im){
      if(my !== tok) return; S.cv = stAdTemplate(f, im[0], im[1], im[2], S.me ? { img:S.me, name:$('adMeName').value, title:$('adMeTitle').value } : null); var cv = $('adCv'); cv.width = S.cv.width; cv.height = S.cv.height; cv.getContext('2d').drawImage(S.cv, 0, 0);
      $('adCap').value = stAdCaption(f);
    });
  }
  function fill(){ var sc = ST_AD_SCREENS[parseInt($('adScreen').value, 10) || 0]; $('adHead').value = sc[2]; $('adB1').value = sc[3][0]; $('adB2').value = sc[3][1]; $('adB3').value = sc[3][2]; draw(); }
  $('adScreen').addEventListener('change', fill); $('adFmt').addEventListener('change', draw);
  ['adHead', 'adSub', 'adB1', 'adB2', 'adB3', 'adCta', 'adSite', 'adContact', 'adMeName', 'adMeTitle'].forEach(function(id){ $(id).addEventListener('input', function(){ var my = ++tok; setTimeout(function(){ if(my === tok) draw(); }, 250); }); });
  $('adNext').addEventListener('click', function(){ $('adScreen').value = String(((parseInt($('adScreen').value, 10) || 0) + 1) % ST_AD_SCREENS.length); fill(); });
  $('adPng').addEventListener('click', function(){ if(!S.cv) return; S.cv.toBlob(function(b){ if(!b) return; saveBlobFile('pesa-ad-' + $('adFmt').value + '-' + todayKey() + '.png', b).then(function(ok){ if(ok) toast(tr('Saved')); }); }, 'image/png'); });
  $('adShare').addEventListener('click', function(){ if(!S.cv) return; S.cv.toBlob(function(b){ try{ var file = new File([b], 'pesa-ad.png', { type:'image/png' }); if(navigator.canShare && navigator.canShare({ files:[file] })){ navigator.share({ files:[file], text:$('adCap').value }).catch(function(){}); return; } }catch(e){} $('adMsg').textContent = tr('Sharing is not available here. Use Download picture instead.'); }, 'image/png'); });
  $('adCopy').addEventListener('click', function(){ copyText($('adCap').value, tr('Caption copied')); });
  $('adPhoto').addEventListener('click', function(){ $('adPhotoFile').click(); });
  $('adPhotoFile').addEventListener('change', function(){
    var fl = $('adPhotoFile').files && $('adPhotoFile').files[0]; if(!fl) return;
    stLoadFile(fl, 500).then(function(c){ var url = ''; try{ url = c.toDataURL('image/jpeg', 0.86); localStorage.setItem('pesa_ad_photo', url); }catch(e){} var im = new Image(); im.onload = function(){ S.me = im; draw(); $('adMsg').textContent = tr('Your picture is added. It stays on this device and is used in every advert until you take it out.'); }; im.src = url || c.toDataURL(); }, function(){ $('adMsg').textContent = tr('That file is not a picture Pesa can read. Choose a JPG or PNG photo.'); });
    $('adPhotoFile').value = '';
  });
  $('adPhotoX').addEventListener('click', function(){ S.me = null; try{ localStorage.removeItem('pesa_ad_photo'); }catch(e){} draw(); $('adMsg').textContent = tr('Your picture is out of the advert.'); });
  var cg = $('adChgGo'); if(cg) cg.addEventListener('click', function(){
    var ask = $('adChg').value.trim(); if(!ask){ $('adMsg').textContent = tr('Type what to change first.'); return; }
    var old = $('adCap').value; cg.disabled = true; $('adMsg').textContent = tr('Blaze is rewriting the caption');
    aiAsk('Rewrite this social media post as asked. Keep every fact. Do not use dashes. Do not claim approval, accreditation or that anything is fully secure. Do not add prices. Reply with the new post only. Request: ' + ask + '. Post: ' + old).then(function(a){ cg.disabled = false; var t = String((a && a.text) || '').trim(); if(t){ $('adCap').value = t; $('adMsg').textContent = tr('Rewritten. Read it before you post.'); } else $('adMsg').textContent = tr('Blaze gave no text. The caption is unchanged.'); }, function(){ cg.disabled = false; $('adMsg').textContent = tr('I could not reach Blaze just now. The caption is unchanged.'); });
  });
  $('adVid').addEventListener('click', function(){
    var n = parseInt($('adVidN').value, 10) || 5, start = parseInt($('adScreen').value, 10) || 0, f = vals(), list = []; for(var i = 0; i < n; i++) list.push(ST_AD_SCREENS[(start + i) % ST_AD_SCREENS.length]);
    var b = $('adVid'); b.disabled = true; $('adMsg').textContent = tr('Making the video. Keep this open, it takes about ' + (n * 3) + ' seconds.');
    stAdVideo(f, list, S.me ? { img:S.me, name:$('adMeName').value, title:$('adMeTitle').value } : null, function(k){ $('adMsg').textContent = tr('Making the video') + ' ' + k + '/' + n; }).then(function(res){
      b.disabled = false; if(!res){ $('adMsg').textContent = tr('This browser cannot make videos. The pictures still work.'); return; }
      saveBlobFile('pesa-ad-' + f.fmt + '-' + todayKey() + '.' + res.ext, res.blob).then(function(ok){ $('adMsg').textContent = ok ? tr('Video saved.') : tr('The video could not be saved.'); });
    }, function(){ b.disabled = false; $('adMsg').textContent = tr('The video could not be made.'); });
  });
  $('adX').addEventListener('click', closeModal);
  draw();
}

/* a silent slideshow video of the chosen screens, drawn and recorded on this device (webm, or mp4 where the browser makes it) */
function stAdVideo(f, list, me, progress, opts){
  opts = opts || {};
  var MR = window.MediaRecorder; if(!MR || !HTMLCanvasElement.prototype.captureStream) return Promise.resolve(null);
  var types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = '';
  for(var i = 0; i < types.length; i++){ try{ if(MR.isTypeSupported(types[i])){ mime = types[i]; break; } }catch(e){} }
  var F = ST_AD_FORMATS[f.fmt] || ST_AD_FORMATS.square, sc = (opts.maxSide || 960) / Math.max(F.w, F.h), W = Math.round(F.w * sc), H = Math.round(F.h * sc), per = opts.perMs || 3000, fade = Math.min(500, per / 3);
  return Promise.all([stAdImage(new URL('icon-192.png', location.href).href), stAdImage(new URL('site/img/qr-app.svg', location.href).href)].concat(list.map(function(s){ return stAdImage(new URL('site/img/' + s[0] + '.webp', location.href).href); }))).then(function(im){
    var frames = list.map(function(s, k){ var ff = Object.assign({}, f, { headline:s[2], bullets:s[3] }); if(k === 0 && f.headline) ff.headline = f.headline; return stAdTemplate(ff, im[2 + k], im[0], im[1], me); });
    var cv = stNewCanvas(W, H), x = cv.getContext('2d'), stream = cv.captureStream(30), rec = new MR(stream, mime ? { mimeType:mime, videoBitsPerSecond:2500000 } : {}), chunks = [];
    return new Promise(function(resolve, reject){
      rec.ondataavailable = function(e){ if(e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function(){ reject(new Error('rec')); };
      rec.onstop = function(){ var type = (rec.mimeType || mime || 'video/webm').split(';')[0]; resolve({ blob:new Blob(chunks, { type:type }), ext:/mp4/.test(type) ? 'mp4' : 'webm' }); };
      var t0 = performance.now(), total = per * frames.length, last = -1;
      function tick(){
        var t = performance.now() - t0; if(t >= total){ x.drawImage(frames[frames.length - 1], 0, 0, W, H); setTimeout(function(){ try{ rec.stop(); }catch(e){} }, 150); return; }
        var k = Math.min(frames.length - 1, Math.floor(t / per)), into = t - k * per;
        x.globalAlpha = 1; x.drawImage(frames[k], 0, 0, W, H);
        if(k > 0 && into < fade){ x.globalAlpha = 1 - into / fade; x.drawImage(frames[k - 1], 0, 0, W, H); x.globalAlpha = 1; }
        if(k !== last){ last = k; if(progress) progress(k + 1); }
        setTimeout(tick, 33);
      }
      rec.start(250); tick();
    });
  });
}
/* "make an advert for Pesa", "Pesa poster about the stock screen", "story ad for the Pesa app" */
function docAdRequest(t){
  var q = String(t || '').trim().replace(/[?!.]+$/, ''), l = q.toLowerCase();
  if(/^(how|where|what|why|when|can i|explain|tell me|show me how)\b/.test(l)) return null;
  var verb = /\b(add|put|include|make|create|design|do|prepare|generate|build|produce|write|i need|i want|give me)\b|^(?:advertise|market|promote|marketing|advert|ad|poster|flyer|banner|promo)\b/.test(l);
  var kindRe = /\b(videos?|adverts?|ads?|advertisement|advertising|poster|flyer|flier|marketing|promo(?:tion|tional)?|banner|social media|facebook|instagram|whatsapp status|tiktok|story|stories|campaign)\b/;
  var about = /\b(pesa|the app|our app|my app|(?:my|our) (?:picture|photo|face))\b/.test(l) && !/\b(for|of) (?:the |my |a |an )?(?!pesa|app|our)(?:product|item|bread|milk)\b/.test(l);
  if(!(verb && kindRe.test(l) && about) && !/^(advertise|market|promote)\s+(pesa|the app|our app)\b/.test(l)) return null;
  var fmt = /\b(story|stories|status|tiktok|reel)\b/.test(l) ? 'story' : /\b(poster|flyer|flier|print|a4)\b/.test(l) ? 'poster' : /\b(banner|facebook ad|cover|landscape|wide)\b/.test(l) ? 'banner' : 'square';
  var screen = ''; ST_AD_SCREENS.forEach(function(s){ if(!screen && s[4].test(l)) screen = s[0]; });
  var vid = /\bvideo\b/.test(l), pic = /\b(my|our) (picture|photo|face)\b/.test(l);
  return { text:(vid ? 'The Ad Maker makes a silent slideshow video of the app screens. Tap Make a video there. ' : '') + (pic ? 'Tap Add my picture there and I will put it in every advert. ' : '') + 'Opening the Pesa Ad Maker: ' + ST_AD_FORMATS[fmt].name + (screen ? ' about the ' + ST_AD_SCREENS.filter(function(s){ return s[0] === screen; })[0][1].toLowerCase() + ' screen' : '') + '. Change any word, pick another screen or size, then download or share it. A caption is ready to copy.', open:true, run:function(){ openAdSheet({ fmt:fmt, screen:screen }); } };
}
