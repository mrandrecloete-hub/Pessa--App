/* ============================== LINKS IN DOCUMENTS ==============================
   Web addresses, email addresses and phone numbers in any document open with one tap. newPdfDoc() records every line of text it
   draws (xpCapture), so this one place covers every PDF. Word, Excel, web page and rich text files use the same finder.
   Only https, http, mailto and tel are ever made. Bank, tax and invoice numbers are never taken for a phone number. */
var DL_WEB = /(?:https?:\/\/|www\.)[^\s<>"'|]+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com\.na|co\.na|org\.na|gov\.na|co\.za|com|na|org|net|africa|shop|store|app|info|biz|online)\b(?:\/[^\s<>"'|]*)?/gi;
var DL_MAIL = /[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
var DL_TEL = /(?:\+|\b00)\d(?:[ .()-]{0,2}\d){7,13}(?!\d)|\b0[68]\d(?:[ .-]?\d){6,7}(?![\d])/g;
var DL_NOTEL = /(?:acc(?:ount|t)?|bank|branch|vat|tin|tax|reg(?:istration)?|id|barcode|invoice|receipt|order|quote|ref(?:erence)?|rekening|konto|steuer|btw)\b[^0-9+]{0,16}$/i;
function dlSecret(){   // the numbers of the business that are not phone numbers
  var out = {}, S = State.settings || {}, C = State.company || {};
  [S, C].forEach(function(o){ Object.keys(o).forEach(function(k){ var v = o[k]; if(/bank|acc|vat|tax|tin|reg/i.test(k) && (typeof v === 'string' || typeof v === 'number') && String(v).length < 200) String(v).split(/[\n,;|]/).forEach(function(x){ var d = x.replace(/\D/g, ''); if(d.length > 6) out[d] = 1; }); }); });
  return out;
}
/** Finds what can be opened in a text: [{ s, e, url }], in order, never overlapping. broken: addresses that were cut over two lines. */
function dlFind(text, broken){
  var t = String(text == null ? '' : text), out = [], m;
  if(t.length < 5 || t.length > 5000 || !/[@.]|\d{2}/.test(t)) return out;
  function add(s, e, url){ if(e > s && !out.some(function(o){ return s < o.e && e > o.s; })) out.push({ s:s, e:e, url:url }); }
  // the longest piece wins: a text can be measured at more than one width, and then it was cut in more than one way
  var cut = []; (broken || []).forEach(function(b){ b.parts.concat([b.parts.join(' '), b.parts.join('')]).forEach(function(p, i){ cut.push({ p:p, url:b.url, first:i === 0 || i >= b.parts.length }); }); });
  cut.sort(function(x, y){ return y.p.length - x.p.length; }).forEach(function(c){ if(c.p.length < 4) return; var i = t.indexOf(c.p); if(i > -1 && (c.first || i === 0)) add(i, i + c.p.length, c.url); });
  DL_MAIL.lastIndex = 0; while((m = DL_MAIL.exec(t))) add(m.index, m.index + m[0].length, 'mailto:' + m[0]);
  DL_WEB.lastIndex = 0;
  while((m = DL_WEB.exec(t))){
    var w = m[0].replace(/[.,;:!?)\]}’”]+$/, ''), u = /^https?:\/\//i.test(w) ? w : 'https://' + w;
    if(t.charAt(m.index - 1) === '@') continue;
    try{ var p = new URL(u); if(!/^https?:$/.test(p.protocol) || p.username || p.password || p.hostname.indexOf('.') < 0) continue; }catch(e){ continue; }
    add(m.index, m.index + w.length, u);
  }
  var no = null; DL_TEL.lastIndex = 0;
  while((m = DL_TEL.exec(t))){
    var d = m[0].replace(/\D/g, ''), before = t.slice(0, m.index), after = t.slice(m.index + m[0].length);
    if(/[\d\/#.-]$|[A-Za-z]$/.test(before) || /^[\/-]?\d|^[A-Za-z]/.test(after) || DL_NOTEL.test(before)) continue;
    if(/^\+?\d{4}-\d\d-\d\d/.test(m[0])) continue;
    no = no || dlSecret(); if(no[d]) continue;
    if(m[0].charAt(0) !== '+'){ if(d.slice(0, 2) === '00') d = d.slice(2); else d = '264' + d.slice(1); }
    if(d.length < 9 || d.length > 15) continue;
    add(m.index, m.index + m[0].length, 'tel:+' + d);
  }
  return out.sort(function(a, b){ return a.s - b.s; });
}
/** Puts the links in a PDF while it is drawn. Called by newPdfDoc after xpCapture, so it sees the text exactly as it lands on the page. */
function dlPdf(d){
  if(typeof d.link !== 'function' || d.__dl) return; var cap = d.__dl = { broken:[], n:0 }, k = d.internal.scaleFactor;
  var split = d.splitTextToSize.bind(d), text = d.text.bind(d);
  d.splitTextToSize = function(t){
    var r = split.apply(d, arguments);
    try{   // a long address that does not fit is cut over lines, or cut off: every piece must still open the whole address
      if(typeof t === 'string' && Array.isArray(r) && r.length > 1) dlFind(t).forEach(function(f){
        var at = 0, parts = [];
        r.forEach(function(line){ var i = line ? t.indexOf(line, at) : -1; if(i < 0) return; at = i + line.length; var a = Math.max(i, f.s), b = Math.min(at, f.e); if(b > a) parts.push(t.slice(a, b)); });
        if(parts.length > 1 && !cap.broken.some(function(b){ return b.url === f.url && b.parts.join('\n') === parts.join('\n'); })) cap.broken.push({ url:f.url, parts:parts });
      });
    }catch(e){}
    return r;
  };
  d.text = function(t, x, y, opt){
    var res = text.apply(d, arguments);
    try{
      var o = opt || {}; if(o.angle || o.maxWidth || typeof x !== 'number' || typeof y !== 'number') return res;
      var fs = d.getFontSize(), lh = (o.lineHeightFactor || d.getLineHeightFactor()) * fs / k, cs = d.getCharSpace ? (d.getCharSpace() || 0) : 0;
      (Array.isArray(t) ? t : [t]).forEach(function(line, i){
        line = String(line == null ? '' : line); var fd = dlFind(line, cap.broken); if(!fd.length) return;
        var wide = function(s){ return d.getTextWidth(s) + cs * s.length; }, w = wide(line), x0 = o.align === 'right' ? x - w : (o.align === 'center' ? x - w / 2 : x), ly = y + i * lh;
        fd.forEach(function(f){
          var fx = x0 + wide(line.slice(0, f.s)), fw = wide(line.slice(f.s, f.e)), h = fs / k;
          d.link(fx, ly - h * 0.95, fw, h * 1.3, { url:f.url }); cap.n++;
          // a fine line under it, in the colour of the words. Written straight to the page, so the colours of the drawing that follows do not change
          var c = (d.__cap && d.__cap.st.text) || [0, 0, 0], H = d.internal.pageSize.getHeight(), n = function(v){ return (v * k).toFixed(2); }, uy = n(H - ly - h * 0.13);
          d.internal.write('q ' + c.map(function(v){ return (v / 255).toFixed(3); }).join(' ') + ' RG ' + (Math.max(0.35, fs * 0.045)).toFixed(2) + ' w [] 0 d ' + n(fx) + ' ' + uy + ' m ' + n(fx + fw) + ' ' + uy + ' l S Q');
        });
      });
    }catch(e){}
    return res;
  };
}
/** The shop's phone, email and web address as one line, for the Word, web page and rich text copies: their page footer is not carried over. */
function dlContact(){ try{ var c = pdContacts(); return [c.phone, c.email, c.web].filter(Boolean).join('   |   '); }catch(e){ return ''; } }
/** Cuts a text in plain and linked pieces: fn(piece, url or '') for each, joined. */
function dlJoin(text, broken, fn){
  var t = String(text == null ? '' : text), at = 0, out = ''; dlFind(t, broken).forEach(function(f){ if(f.s > at) out += fn(t.slice(at, f.s), ''); out += fn(t.slice(f.s, f.e), f.url); at = f.e; });
  return at < t.length ? out + fn(t.slice(at), '') : out;
}
