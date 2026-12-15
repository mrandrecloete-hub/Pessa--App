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
