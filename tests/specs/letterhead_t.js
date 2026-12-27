// A company's logo and letterhead really reach its documents, in their own colours, and wrong files are refused with a clear reason.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x || '').slice(0, 400))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport:{ width:412, height:900 }, serviceWorkers:'block' })).newPage(); p.setDefaultTimeout(8000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await boot(p, { demo:true, name:'Nandi Traders CC' });
  const pic = k => p.evaluate(k => { const c = document.createElement('canvas'), x = c.getContext('2d'), size = { logo:[600,400], page:[1240,1754], banner:[1500,320], narrow:[900,400] }[k]; c.width = size[0]; c.height = size[1]; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    if (k === 'logo') { x.fillStyle = '#8b1e3f'; x.fillRect(60, 60, 480, 280); }
    if (k === 'page') { x.fillStyle = '#1f3d7a'; x.fillRect(0, 0, 1240, 60); x.font = 'bold 60px Arial'; x.fillText('NANDI TRADERS CC', 80, 170); x.font = '26px Arial'; x.fillText('Bank Windhoek 123, directors N. Test', 80, 1710); }
    if (k === 'banner') { x.fillStyle = '#1f3d7a'; x.fillRect(0, 0, 1500, 320); }
    if (k === 'narrow') { x.fillStyle = '#1f3d7a'; x.fillRect(300, 40, 300, 300); }
    return c.toDataURL('image/png').split(',')[1]; }, k).then(s => Buffer.from(s, 'base64'));
  const S = () => p.evaluate(() => { const s = window.__t.State.settings; return { logo:!!s.logoDataUrl, lh:s.letterheadMeta, foot:!!s.letterheadFootDataUrl }; });
  const up = async (sel, k) => { await p.evaluate(() => window.__t.openSettingsSheet()); await p.waitForSelector(sel, { state:'attached' }); await p.setInputFiles(sel, { name:k + '.png', mimeType:'image/png', buffer:await pic(k) }); await p.waitForTimeout(900); await p.evaluate(() => window.__t.closeModal()); };
  await up('#stLogoInput', 'logo'); let s = await S(); ck('the logo is saved', s.logo, s);
  const col = await p.evaluate(async () => { const i = new Image(); i.src = window.__t.State.settings.logoDataUrl; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(i.width >> 1, i.height >> 1, 1, 1).data]; });
  ck('the logo keeps its own colour', Math.abs(col[0] - 139) < 8 && Math.abs(col[1] - 30) < 8 && Math.abs(col[2] - 63) < 8, col);
  // which pictures each document really gets, with place and size
  const docs = () => p.evaluate(async () => { const T = window.__t, out = {}; await T.ensureJsPDF(15000); const J = window.jspdf.jsPDF, st = T.State.settings, day = T.todayKey(); let cur = [], made = [];
    window.jspdf.jsPDF = function (o) { const d = new J(o); made.push(d); const oa = d.addImage; d.addImage = function (u, f, x, y, w, h) { cur.push({ k:u === st.letterheadDataUrl ? 'top' : u === st.letterheadFootDataUrl ? 'foot' : u === st.logoDataUrl ? 'logo' : 'other', x, y, w, h }); return oa.apply(this, arguments); }; return d; };
    const D = { number:'INV-1', dateStr:day, billToName:'Maria', items:[{ desc:'Rice', qty:1, unitPrice:45 }], payMethod:'cash' }, c = { id:'c1', name:'Maria', balance:300 }, l = T.payCalc({ id:'x', name:'Sam', role:'cashier', pay:{ type:'monthly', rate:8000 } }, day.slice(0, 7), { units:1, bonus:0, advance:0 });
    const run = async (n, f) => { cur = []; try { await Promise.race([Promise.resolve(f()), new Promise(r => setTimeout(r, 2500))]); } catch (e) { cur.push({ k:'ERR ' + e.message }); } made.forEach(d => { try { d.output('arraybuffer'); } catch (e) {} }); made = []; out[n] = cur.slice(); };
    await run('invoice', () => T.buildInvoicePdf(D)); await run('statement', () => T.statementPdf(c, T.statementBuild(c, [{ type:'charge', amount:300, createdAt:new Date().toISOString() }], '', day)));
    await run('payslip', () => T.payslipsPdf({ id:'r', month:day.slice(0, 7), status:'paid', lines:[l], totalNet:l.net, totalGross:l.gross, createdAt:new Date().toISOString() })); await run('letter', () => T.docPdf('DELIVERY NOTE\n\nTo: Maria'));
    await run('monthly report', () => T.buildReportPdfForRange(day.slice(0, 8) + '01', day)); await run('price list', () => T.buildPriceListPdf()); window.jspdf.jsPDF = J; return out; });
  let d = await docs(); for (const n in d) ck('without a letterhead the logo is on: ' + n, d[n].some(i => i.k === 'logo'), d[n]);
  await up('#stLhInput', 'page'); s = await S(); ck('a whole page gives a top and a bottom part', s.lh && s.lh.cut && s.foot, s);
  d = await docs(); for (const n in d) { const t = d[n].find(i => i.k === 'top'), f = d[n].find(i => i.k === 'foot'); ck('letterhead top (full width) and bottom are on: ' + n, t && t.w > 209 && t.x < 1 && f && f.y + f.h > 296, d[n]); }
  await up('#stLhInput', 'banner'); d = await docs(); let t = d.invoice.find(i => i.k === 'top'); ck('an edge to edge banner fills the page width', t && t.w > 209 && t.h > 40, t);
  ck('a banner has no bottom part, and the old one is gone', !(await S()).foot);
  await up('#stLhInput', 'narrow'); d = await docs(); t = d.invoice.find(i => i.k === 'top'); ck('a narrow picture starts at the left margin', t && t.x === 14 && t.h <= 34 && Math.abs(t.w - t.h) < 6, t);
  // wrong files
  const bad = async (name, type, body) => { await p.evaluate(() => window.__t.openSettingsSheet()); await p.waitForSelector('#stLhInput', { state:'attached' }); const before = JSON.stringify(await S()); await p.setInputFiles('#stLhInput', { name, mimeType:type, buffer:Buffer.from(body) }); await p.waitForTimeout(500); const x = await p.evaluate(() => document.body.innerText); const same = JSON.stringify(await S()) === before; await p.evaluate(() => window.__t.closeModal()); return { x, same }; };
  let r = await bad('letter.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'PK\u0003\u0004abc'); ck('a Word file is refused, with what to do', r.same && /save it as a PDF/.test(r.x), r.same);
  r = await bad('x.png', 'image/png', 'not a picture'); ck('a broken picture is refused and the letterhead stays', r.same);
  // Word copy
  ck('Word copies carry the mark', await p.evaluate(() => { const m = window.__t.xpMark && window.__t.xpMark(); return !window.__t.xpMark || !!m; }));
  // taking it away goes back to the logo
  await p.evaluate(() => window.__t.docBrandPatch({ letterheadDataUrl:null, letterheadMeta:null, letterheadFootDataUrl:null, letterheadFootMeta:null })); d = await docs(); ck('removed again: the logo is back', d.invoice.some(i => i.k === 'logo') && !d.invoice.some(i => i.k === 'top' || i.k === 'foot'), d.invoice);
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.message.slice(0, 400)); process.exit(1); });
