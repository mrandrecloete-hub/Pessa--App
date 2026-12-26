// Attaching documents: a Word file is read on the device, then opened for editing with Blaze's change box.
const { chromium } = require('playwright'); const fs=require('fs');
// a small Word file made here: a zip with one packed part
function docx(xml){ const z=require('zlib'), n=Buffer.from('word/document.xml'), d=Buffer.from(xml), c=z.deflateRawSync(d), crc=z.crc32(d)>>>0;
 const l=Buffer.alloc(30); l.writeUInt32LE(0x04034b50,0); l.writeUInt16LE(20,4); l.writeUInt16LE(8,8); l.writeUInt32LE(crc,14); l.writeUInt32LE(c.length,18); l.writeUInt32LE(d.length,22); l.writeUInt16LE(n.length,26);
 const h=Buffer.alloc(46); h.writeUInt32LE(0x02014b50,0); h.writeUInt16LE(20,4); h.writeUInt16LE(20,6); h.writeUInt16LE(8,10); h.writeUInt32LE(crc,16); h.writeUInt32LE(c.length,20); h.writeUInt32LE(d.length,24); h.writeUInt16LE(n.length,28);
 const e=Buffer.alloc(22); e.writeUInt32LE(0x06054b50,0); e.writeUInt16LE(1,8); e.writeUInt16LE(1,10); e.writeUInt32LE(46+n.length,12); e.writeUInt32LE(30+n.length+c.length,16); return Buffer.concat([l,n,c,h,n,e]); }
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForSelector('#agClip');
 const buf=docx('<w:document xmlns:w="x"><w:body><w:p><w:r><w:t>Dear Maria &amp; John,</w:t></w:r></w:p><w:p><w:r><w:t>Your order of N$ 250 is ready.</w:t></w:r></w:p><w:p><w:r><w:t>Regards</w:t></w:r></w:p></w:body></w:document>');
 await p.click('#agClip');
 await p.setInputFiles('#aiAttachFile',{name:'letter.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:buf});
 await p.waitForTimeout(800);
 const d=await p.evaluate(()=>({doc:window.__t._ai.doc,kind:window.__t._ai.docText,name:window.__t._ai.docName}));
 ck('the words of a Word file are read, with & and line breaks', d.kind===true&&/Dear Maria & John,\nYour order of N\$ 250 is ready\.\nRegards/.test(d.doc), d);
 const r=await p.evaluate(()=>{ const x=window.__t.docsAiParse('shorten my document'); return x&&{text:x.text,open:!!x.open}; });
 ck('"shorten my document" opens the attached document', r&&r.open&&/letter\.docx/.test(r.text), r);
 await p.evaluate(()=>{ const x=window.__t.docsAiParse('summarise the attached document'); x.run(); }); await p.waitForSelector('#dlText');
 ck('the document opens in the editor with the text', /Dear Maria/.test(await p.inputValue('#dlText')));
 const chg=await p.$('#dlChg'); ck('the change box is prefilled with the instruction when Blaze is on, or hidden when it is off', chg? /Summarise/.test(await p.inputValue('#dlChg')) : true);
 const bad=await p.evaluate(()=>window.__t.aiDocxText(new TextEncoder().encode('not a zip file at all, just some text here').buffer).then(()=>'read',e=>String(e.message)));
 ck('a file that is not a Word file is refused', bad==='notzip', bad);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
